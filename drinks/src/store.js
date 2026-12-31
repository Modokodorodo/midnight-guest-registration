// Gedeelde toestand. Twee vormen met dezelfde interface:
//  - lokaal: localStorage, zonder server (ontwikkeling en noodplan)
//  - Supabase: Realtime met polling als vangnet, en een lokale kopie voor offline
import { settings as runtime } from "../../runtime.js";
import { defaults } from "./data.js";

export const isLocal = !runtime.url || new URLSearchParams(location.search).has("lokaal");
export const withMode = (href) => (new URLSearchParams(location.search).has("lokaal") ? href + (href.includes("?") ? "&" : "?") + "lokaal=1" : href);

export class ApiError extends Error {
  constructor(message, status = 0) { super(message); this.status = status; }
}
export async function request(path, { method = "GET", body, token, prefer } = {}) {
  const headers = { apikey: runtime.key, "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  if (prefer) headers.Prefer = prefer;
  let res, text;
  try {
    res = await fetch(runtime.url + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(8000),
    });
    text = await res.text();
  } catch { throw new ApiError("Geen verbinding."); }
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  if (!res.ok) throw new ApiError(data?.message || data?.msg || data?.error_description || "De dienst antwoordt niet.", res.status);
  return data;
}

function emitter() {
  const set = new Set();
  return { on: (f) => (set.add(f), () => set.delete(f)), emit: () => set.forEach((f) => f()) };
}
const readJson = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const writeJson = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };

// ---------------------------------------------------------------- lokaal
const LOCAL = "bar.lokaal.v1";
export function localStore() {
  const { on, emit } = emitter();
  let state = readJson(LOCAL) || defaults();
  addEventListener("storage", (e) => { if (e.key === LOCAL) { state = readJson(LOCAL) || defaults(); emit(); } });
  return {
    local: true, on, get state() { return state; }, status: "lokaal", start() { emit(); }, retry() {},
    async write(op) {
      const next = structuredClone(readJson(LOCAL) || state);
      const result = applyOp(next, op);
      next.revision++;
      try { localStorage.setItem(LOCAL, JSON.stringify(next)); } catch { throw new ApiError("De browser kan niets bewaren."); }
      state = next;
      emit();
      return result;
    },
  };
}

// Voert een bewerking uit op een toestand. Zelfde betekenis als de SQL-functies.
export function applyOp(state, op) {
  const ing = (id) => state.ingredients.find((i) => i.id === id);
  if (op.type === "patch") {
    const row = state[op.table].find((x) => x.id === op.id);
    if (!row) throw new ApiError("Niet gevonden.");
    if (op.expect && Object.entries(op.expect).some(([k, v]) => row[k] !== v)) throw new ApiError("Iemand anders heeft dit intussen gewijzigd.", 409);
    Object.assign(row, op.patch);
  } else if (op.type === "settings") Object.assign(state.settings, op.patch);
  else if (op.type === "order") {
    const rows = op.ids.map((id) => state.recipes.find((r) => r.id === id));
    const slots = rows.map((r) => r.sort).sort((a, b) => a - b);
    rows.forEach((r, i) => { r.sort = slots[i]; });
  } else if (op.type === "recipe") {
    const i = state.recipes.findIndex((r) => r.id === op.recipe.id);
    if (i < 0) state.recipes.push(op.recipe); else state.recipes[i] = op.recipe;
  } else if (op.type === "ingredient") {
    if (ing(op.ingredient.id)) throw new ApiError("Dit ingrediënt bestaat al.");
    state.ingredients.push(op.ingredient);
  } else if (op.type === "stock") {
    const i = ing(op.id), before = Number(i.quantity) || 0;
    const after = op.kind === "refill" ? before + op.amount : op.kind === "set" ? op.amount : 0;
    if (after === 0) i.status = "op"; else if (before === 0 || i.status === "op") i.status = "beschikbaar";
    i.quantity = after; i.tracked = true; i.confirmed ||= after > 0;
  } else if (op.type === "made") {
    if (op.uses.some((u) => !(ing(u.id)?.quantity >= u.amount))) throw new ApiError("Onvoldoende voorraad");
    for (const u of op.uses) ing(u.id).quantity = Math.round((ing(u.id).quantity - u.amount) * 100) / 100;
  } else if (op.type === "reset") {
    for (const i of state.ingredients) {
      i.status = i.default_status; i.quantity = i.start_quantity;
      if (i.start_quantity == null) i.tracked = false;
    }
  }
  return true;
}

// ---------------------------------------------------------------- Supabase
// fetchState haalt de volledige toestand op; send voert een bewerking uit.
export function remoteStore({ fetchState, send, cacheKey = null, fallback = null }) {
  const { on, emit } = emitter();
  let state = (cacheKey && readJson(cacheKey)) || fallback, status = "verbinden", loaded = false;
  let seq = 0, busy = false, again = false, pollTimer, socket;
  const setStatus = (s) => { if (s !== status) { status = s; emit(); } };

  async function sync() {
    if (busy) { again = true; return; }
    busy = true;
    const my = ++seq;
    try {
      const next = await fetchState();
      if (my === seq && (!loaded || next.revision >= state.revision)) {
        state = next; loaded = true;
        if (cacheKey) writeJson(cacheKey, state);
      }
      status = "live"; emit();
    } catch (e) {
      api.error = e;
      setStatus(e.status === 401 || e.status === 403 ? "geweigerd" : e.status === 404 ? "niet-geactiveerd" : "offline");
    } finally {
      busy = false;
      if (again) { again = false; sync(); }
    }
  }
  async function poll() {
    clearTimeout(pollTimer);
    try {
      if (status !== "live") await sync();
      else {
        const [row] = await request("/rest/v1/bar_revision?select=revision&id=eq.1");
        if (row && row.revision !== state.revision) await sync();
      }
    } catch { setStatus("offline"); }
    // Realtime meldt wijzigingen meteen; polling vangt een stille verbinding op.
    clearTimeout(pollTimer);
    pollTimer = setTimeout(poll, socket?.live && status === "live" ? 15000 : 4000);
  }
  const wake = () => { if (document.visibilityState !== "hidden") { socket?.check(); poll(); } };
  const api = {
    local: false, on, error: null,
    get state() { return state; }, get status() { return status; }, get loaded() { return loaded; },
    start() {
      socket = realtime(sync);
      addEventListener("online", wake);
      addEventListener("offline", () => setStatus("offline"));
      addEventListener("pageshow", wake);
      document.addEventListener("visibilitychange", wake);
      emit(); poll();
    },
    retry: () => sync(),
    async write(op) {
      const r = await send(op);
      if (state) { const next = structuredClone(state); applyOp(next, op); state = next; }
      sync();
      return r;
    },
  };
  return api;
}

export const publicStore = () => isLocal ? localStore() : remoteStore({
  cacheKey: "bar.kaart.v1", fallback: defaults(),
  fetchState: () => request("/rest/v1/rpc/bar_menu", { method: "POST", body: {} }),
});

// Minimale Supabase Realtime-client: volgt enkel het revisienummer.
function realtime(onChange) {
  const self = { live: false, check() { if (!ws || ws.readyState > 1) connect(); } };
  let ws, beat, retry, wait = 1000, pending = false;
  function connect() {
    clearTimeout(retry); clearInterval(beat);
    let ref = 1;
    const mine = ws = new WebSocket(runtime.url.replace(/^http/, "ws") + "/realtime/v1/websocket?apikey=" + encodeURIComponent(runtime.key) + "&vsn=1.0.0");
    const push = (topic, event, payload) => mine.send(JSON.stringify({ topic, event, payload, ref: String(ref++), join_ref: topic === "phoenix" ? null : "1" }));
    mine.onopen = () => {
      pending = false;
      push("realtime:bar", "phx_join", { config: { broadcast: { self: false }, presence: { key: "" }, postgres_changes: [{ event: "UPDATE", schema: "public", table: "bar_revision" }] } });
      beat = setInterval(() => { if (pending) return mine.close(); pending = true; push("phoenix", "heartbeat", {}); }, 25000);
    };
    mine.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.topic === "phoenix") pending = false;
      else if (m.event === "postgres_changes") onChange();
      else if (m.event === "system") {
        self.live = m.payload?.status === "ok";
        if (self.live) { wait = 1000; onChange(); } else mine.close();
      } else if (m.event === "phx_error" || m.event === "phx_close") mine.close();
    };
    mine.onclose = () => {
      if (mine !== ws) return;
      self.live = false; clearInterval(beat);
      retry = setTimeout(connect, wait); wait = Math.min(wait * 2, 30000);
    };
  }
  connect();
  return self;
}
