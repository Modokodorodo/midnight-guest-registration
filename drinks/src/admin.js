import { h, $, num, uuid, put } from "./dom.js";
import { drinkArt } from "./art.js";
import { OK, LOW, OUT, statusOf, resolveAll, summary, dependents, consumption, isTracked } from "./engine.js";
import { ingredientCategories } from "./data.js";
import { isLocal, localStore, remoteStore, withMode } from "./store.js";
import { createQueue } from "./queue.js";
import { signedIn, signIn, signOut, fetchState, send } from "./session.js";
import { editRecipe, editIngredient } from "./editor.js";

const app = $("#app");
const STATUS = [[OK, "Beschikbaar"], [LOW, "Bijna op"], [OUT, "Op"]];
let store, queue, tab = "voorraad", query = "", only = "alles", undo = [];
const open = new Set();

// ------------------------------------------------------------- aanmelden
function login(message = "") {
  const error = h("p.error", { role: "alert" }, message);
  const email = h("input", { type: "email", autocomplete: "username", required: true }), pass = h("input", { type: "password", autocomplete: "current-password", required: true });
  const remember = h("input", { type: "checkbox" }), submit = h("button.primary", "Aanmelden");
  app.replaceChildren(h("form.login", { onsubmit: async (e) => {
    e.preventDefault(); submit.disabled = true; error.textContent = "";
    try { await signIn(email.value.trim(), pass.value, remember.checked); boot(); }
    catch (err) { error.textContent = err.message; submit.disabled = false; }
  } }, h("p.eyebrow", "Barbeheer"), h("h1", "Wie staat er achter de bar?"), h("p", "Gebruik hetzelfde account als voor het gastenregister."),
    h("label", "E-mailadres", email), h("label", "Wachtwoord", pass),
    h("label.check", remember, h("span", "Aangemeld blijven op dit toestel", h("small", "Alleen op uw eigen telefoon. Dit account geeft ook toegang tot het gastenregister."))), error, submit));
}

// ------------------------------------------------------------- acties
let toastTimer;
const toast = h("div.toast", { role: "status" });
function say(text) { toast.textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.textContent = ""; }, 5000); }

function setStatus(ing, status) {
  if (ing.status === status) {
    if (statusOf(ing, view().settings) !== status) say("De voorraad staat op 0. Kies Bijvullen.");
    return;
  }
  // Wie iets op beschikbaar zet, bevestigt het ook. De reset onthoudt dat.
  const patch = { status, confirmed: ing.confirmed || status !== OUT, default_status: !ing.confirmed && status !== OUT ? OK : ing.default_status };
  const prev = { status: ing.status, confirmed: ing.confirmed, default_status: ing.default_status };
  const op = { type: "patch", table: "ingredients", id: ing.id, patch };
  undo.push({ op, prev, name: ing.name });
  queue.add(op).then((ok) => { if (!ok) { undo = undo.filter((u) => u.op !== op); draw(); } });
}
function undoLast() {
  const u = undo.pop();
  if (!u) return;
  if (!queue.drop(u.op)) queue.add({ type: "patch", table: "ingredients", id: u.op.id, patch: u.prev, expect: { status: u.op.patch.status } });
  say(u.name + " staat terug op “" + STATUS.find(([k]) => k === u.prev.status)[1] + "”.");
  draw();
}
const patchRecipe = (id, patch) => queue.add({ type: "patch", table: "recipes", id, patch });
const stock = (ing, kind, amount = 0) => queue.add({ type: "stock", id: ing.id, kind, amount, request: uuid() });
const view = () => queue.view();

// ------------------------------------------------------------- voorraad
const wait = (table, id) => { const p = queue.pending(table, id); return p && h("span.save", { class: p.error ? "bad" : "" }, p.error ? "Niet opgeslagen" : "Bezig…"); };
function ingredientRow(ing, state) {
  const st = statusOf(ing, state.settings), deps = dependents(ing.id, state), n = deps.required.length, expanded = open.has(ing.id);
  const names = (list) => list.map((r) => r.name).join(", ");
  const tracked = isTracked(ing, state.settings);
  const input = h("input", { type: "number", inputmode: "decimal", min: 0, step: "any", "aria-label": "Hoeveelheid " + ing.name, placeholder: ing.unit || "" });
  const move = (kind) => () => { const v = Number(input.value); if (kind !== "empty" && !(input.value !== "" && v >= 0)) return input.focus(); stock(ing, kind, kind === "empty" ? 0 : v); };
  return h("li.ing", { "data-id": ing.id, class: "st-" + st },
    h("div.ing-head", h("div", h("strong", ing.name), h("div.sub-line", !ing.confirmed && h("span.todo", "Te bevestigen"), tracked && h("span", num(ing.quantity) + " " + ing.unit + " over"), wait("ingredients", ing.id))),
      h("button.link", { type: "button", "data-focus": "x" + ing.id, "aria-expanded": String(expanded), onclick: () => { expanded ? open.delete(ing.id) : open.add(ing.id); draw(); } }, n === 1 ? "1 drankje" : n + " drankjes")),
    h("div.seg", { role: "group", "aria-label": ing.name }, STATUS.map(([k, label]) => h("button", { type: "button", "data-focus": ing.id + k, "data-status": k, "aria-pressed": String(st === k), onclick: () => setStatus(ing, k) }, label))),
    expanded && h("div.deps",
      n > 0 && h("p", h("b", "Verdwijnt als dit op is: "), names(deps.required)),
      deps.alternative.length > 0 && h("p", h("b", "Dient als vervanger in: "), names(deps.alternative)),
      deps.optional.length > 0 && h("p", h("b", "Optioneel in: "), names(deps.optional)),
      !n && !deps.alternative.length && !deps.optional.length && h("p", "Geen enkel drankje gebruikt dit."),
      ing.note && h("p", ing.note),
      state.settings.stock_tracking && ing.unit && h("div.stock", input, h("button", { type: "button", onclick: move("refill") }, "Bijvullen"), h("button", { type: "button", onclick: move("set") }, "Telling"), h("button", { type: "button", onclick: move("empty") }, "Leeg")),
      h("button.link", { type: "button", onclick: () => editIngredient(ing, state, queue) }, "Ingrediënt bewerken")));
}
function drawStock(state) {
  const q = query.trim().toLowerCase();
  const list = state.ingredients.filter((i) => {
    const st = statusOf(i, state.settings);
    return (!q || i.name.toLowerCase().includes(q)) && (only === "alles" || (only === "op" && st === OUT) || (only === "bijna" && st === LOW) || (only === "todo" && !i.confirmed));
  }).sort((a, b) => a.sort - b.sort);
  const known = new Set(ingredientCategories.map(([id]) => id));
  const groups = [...ingredientCategories, ...[...new Set(list.map((i) => i.category))].filter((c) => !known.has(c)).map((c) => [c, c])];
  const out = groups.map(([id, name]) => [name, list.filter((i) => i.category === id)]).filter(([, l]) => l.length)
    .map(([name, l]) => h("section", h("h2", name), h("ul.ings-list", l.map((i) => ingredientRow(i, state)))));
  return [...(out.length ? out : [h("p.none", "Geen ingrediënten gevonden.")]), h("button.secondary.wide", { type: "button", onclick: () => editIngredient(null, state, queue) }, "Ingrediënt toevoegen")];
}

// ------------------------------------------------------------- drankjes
function recipeRow(r, i, list, state) {
  const reason = r.enabled === false ? "Uitgezet" : r.missing.length ? "Op: " + r.missing.map((l) => l.label.toLowerCase()).join(", ") : r.hidden ? "Categorie verborgen" : r.servings != null ? "Nog " + r.servings + (r.servings === 1 ? " portie" : " porties") : "Op de kaart";
  const swap = (d) => () => { const ids = list.map((x) => x.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; queue.add({ type: "order", ids }); };
  const uses = consumption(r, 1, state.settings);
  return h("li.rec", { "data-id": r.id, class: r.available ? "" : "gone" }, drinkArt(r, "rec-art"),
    h("div.rec-text", h("strong", r.name), h("div.sub-line", h("span", reason), wait("recipes", r.id))),
    h("button.switch", { type: "button", role: "switch", "data-focus": "s" + r.id, "aria-checked": String(r.enabled !== false), "aria-label": r.name + " tonen", onclick: () => {
      patchRecipe(r.id, { enabled: r.enabled === false });
      if (r.enabled === false && !r.canMake) say(r.name + " komt pas terug als alles in voorraad is.");
    } }, h("i")),
    h("div.rec-tools",
      h("button", { type: "button", "aria-pressed": String(r.featured), "data-focus": "f" + r.id, onclick: () => patchRecipe(r.id, { featured: !r.featured }) }, r.featured ? "★ Aanrader" : "☆ Aanrader"),
      h("button", { type: "button", disabled: i === 0, "aria-label": r.name + " omhoog", onclick: swap(-1) }, "↑"), h("button", { type: "button", disabled: i === list.length - 1, "aria-label": r.name + " omlaag", onclick: swap(1) }, "↓"),
      h("button", { type: "button", onclick: () => editRecipe(state.recipes.find((x) => x.id === r.id), state, queue) }, "Bewerken"),
      state.settings.stock_tracking && r.available && uses.length > 0 && h("button.made", { type: "button", onclick: async () => {
        if (await queue.add({ type: "made", recipe: r.id, uses, request: uuid() })) say(r.name + " afgeboekt.");
      } }, r.kind === "drink" ? "Geschonken" : "Cocktail gemaakt")));
}
function drawDrinks(state) {
  const all = resolveAll(state), q = query.trim().toLowerCase();
  return [...[...state.categories].sort((a, b) => a.sort - b.sort).map((c) => {
    const list = all.filter((r) => r.category === c.id), shown = list.filter((r) => !q || r.name.toLowerCase().includes(q));
    if (q && !shown.length) return null;
    return h("section", h("header.cat-head", h("h2", c.name), h("button.secondary", { type: "button", "data-focus": "c" + c.id, onclick: () => queue.add({ type: "patch", table: "categories", id: c.id, patch: { hidden: !c.hidden } }) }, c.hidden ? "Categorie tonen" : "Categorie verbergen")),
      h("ul.recs", shown.map((r) => recipeRow(r, list.indexOf(r), list, state))));
  }).filter(Boolean), h("button.secondary.wide", { type: "button", onclick: () => editRecipe(null, state, queue) }, "Drankje toevoegen")];
}

// ------------------------------------------------------------- instellingen
function drawSettings(state) {
  const s = state.settings, set = (patch) => queue.add({ type: "settings", patch });
  const number = (key, label, min, max) => h("label.setting", h("span", label), h("input", { type: "number", min, max, value: s[key], onchange: (e) => { const v = Math.round(Number(e.target.value)); if (v >= min && v <= max) set({ [key]: v }); else e.target.value = s[key]; } }));
  const toggle = (key, label, hint) => h("div.setting", h("span", label, h("small", hint)), h("button.switch", { type: "button", role: "switch", "data-focus": key, "aria-checked": String(Boolean(s[key])), "aria-label": label, onclick: () => set({ [key]: !s[key] }) }, h("i")));
  const pulco = state.ingredients.find((i) => i.id === "pulco-lime");
  return [h("section", h("h2", "Pulco in plaats van limoen"),
    h("p", "Pulco is een concentraat. Zonder verhouding verdwijnen limoencocktails zodra de verse limoenen op zijn. Proef eerst, en vul dan in hoeveel Pulco 10 ml vers limoensap vervangt."),
    pulco && h("label.setting", h("span", "ml Pulco per 10 ml limoensap"), h("input", { type: "number", min: 0, max: 30, step: 0.5, placeholder: "uit", value: pulco.conversion == null ? "" : pulco.conversion * 10,
      onchange: (e) => { const v = Number(e.target.value); queue.add({ type: "patch", table: "ingredients", id: pulco.id, patch: { conversion: v > 0 ? Math.round(v * 10) / 100 : null } }); } }))),
  h("section", h("h2", "Voorraad tellen"), toggle("stock_tracking", "Hoeveelheden bijhouden", "Toont resterende porties en de knop “Cocktail gemaakt”. De gewone knoppen blijven werken.")),
  h("section", h("h2", "Barscherm"), number("idle_seconds", "Terug naar de kaart na (seconden)", 10, 900), number("rotate_seconds", "Volgende pagina na (seconden)", 5, 300), h("div.setting.stack", h("span", "Beeld draaien", h("small", "Hangt het scherm op zijn kant? Kies de stand waarin u de kaart recht leest.")),
      h("div.seg.turns", { role: "group", "aria-label": "Beeld draaien" }, [[0, "Niet"], [90, "Rechtsom"], [180, "Omgekeerd"], [270, "Linksom"]].map(([v, l]) => h("button", { type: "button", "data-focus": "r" + v, "aria-pressed": String((s.kiosk_rotation || 0) === v), onclick: () => set({ kiosk_rotation: v }) }, l)))),
    toggle("show_qr", "QR-code tonen", "Voor de kaart op de telefoon."),
    h("div.links", h("a.secondary", { href: withMode("../?kiosk=1"), target: "_blank", rel: "noopener" }, "Barscherm openen"), h("a.secondary", { href: withMode("../print/"), target: "_blank", rel: "noopener" }, "A3-kaart afdrukken"))),
  h("section", h("h2", "Opnieuw beginnen"), h("p", "Zet elk ingrediënt en elke hoeveelheid terug op de beginvoorraad. Recepten en uitgezette drankjes blijven zoals ze zijn."),
    h("button.danger", { type: "button", onclick: () => { if (confirm("Alle beschikbaarheid en hoeveelheden terugzetten naar de beginvoorraad? Dit geldt voor elk toestel.")) { undo = []; queue.add({ type: "reset" }).then((ok) => ok && say("De beginvoorraad staat terug.")); } } }, "Beschikbaarheid resetten")),
  !isLocal && h("section", h("button.secondary", { type: "button", onclick: () => { signOut(); location.reload(); } }, "Afmelden"))];
}

// ------------------------------------------------------------- opbouw
const TABS = [["voorraad", "Voorraad"], ["drankjes", "Drankjes"], ["instellingen", "Instellingen"]];
const preview = h("dialog.preview", { "aria-label": "Voorbeeld van de kaart" });
function shell() {
  const search = h("input", { type: "search", placeholder: "Zoeken", "aria-label": "Zoeken", oninput: (e) => { query = e.target.value; draw(); } });
  app.replaceChildren(h("header.mast", h("span.brand", h("img", { src: "../../favicon.svg", width: 32, height: 32, alt: "" }), "Midnight", h("span", "/"), "Barbeheer"),
    h("button.link", { type: "button", onclick: () => { preview.replaceChildren(h("button.primary", { type: "button", onclick: () => { preview.close(); preview.replaceChildren(); } }, "Voorbeeld sluiten"), h("iframe", { src: withMode("../"), title: "Kaart voor gasten" })); preview.showModal(); } }, "Bekijk de kaart")),
    h("div.counts", { id: "counts" }), h("div.bar", h("nav.tabsbar", { id: "tabs" }), h("div.find", { id: "find" }, search, h("div.chips", { id: "only" }))), h("main", { id: "main" }), h("div.dock", { id: "dock" }));
  document.body.append(toast, preview);
}
function draw() {
  const dock = $("#dock");
  if (!dock) return;
  if (store.status === "geweigerd") { signOut(); return login(store.error?.message || "Meld u opnieuw aan."); }
  if (!store.state) {
    $("#main").replaceChildren(h("div.none", store.status === "niet-geactiveerd" ? [h("h2", "De database is nog niet klaar."), h("p", "Voer 004_drinks.sql en 005_drinks_seed.sql uit in de Supabase SQL Editor. Dit scherm start daarna vanzelf.")]
      : store.status === "offline" ? "Geen verbinding. We blijven proberen." : "Voorraad laden…"));
    return;
  }
  const state = view(), n = summary(state), focus = document.activeElement?.dataset?.focus;
  $("#counts").replaceChildren(...[[n.cocktails, "cocktails"], [n.mocktails, "mocktails"], [n.out, "op"], [n.low, "bijna op"]].map(([v, l]) => h("div", h("b", v), h("span", l))));
  $("#tabs").replaceChildren(...TABS.map(([id, l]) => h("button", { type: "button", "aria-current": tab === id ? "page" : null, "data-focus": "t" + id, onclick: () => { tab = id; draw(); scrollTo({ top: 0 }); } }, l)));
  $("#find").hidden = tab === "instellingen"; $("#only").hidden = tab !== "voorraad";
  const todo = state.ingredients.filter((i) => !i.confirmed).length;
  $("#only").replaceChildren(...[["alles", "Alles"], ["op", "Op"], ["bijna", "Bijna op"], ["todo", `Te bevestigen (${todo})`]].map(([id, l]) => h("button.chip", { type: "button", "aria-pressed": String(only === id), "data-focus": "o" + id, onclick: () => { only = id; draw(); } }, l)));
  // Invulvelden niet onder iemands vingers vervangen.
  const busy = $("#main").contains(document.activeElement) && document.activeElement.tagName === "INPUT" && document.activeElement.type !== "search";
  if (!busy || $("#main").dataset.tab !== tab) $("#main").replaceChildren(...(tab === "voorraad" ? drawStock(state) : tab === "drankjes" ? drawDrinks(state) : drawSettings(state)).filter(Boolean));
  $("#main").dataset.tab = tab;
  const failed = queue.failed.length, sending = queue.items.length - failed, last = undo.at(-1);
  dock.className = "dock" + (failed || store.status === "offline" ? " bad" : "");
  put(dock, h("span", { role: "status" }, failed ? `${failed} ${failed === 1 ? "wijziging is" : "wijzigingen zijn"} niet opgeslagen.` : store.status === "offline" ? "Geen verbinding." : sending ? "Bezig met opslaan…" : store.local ? "Lokale modus: alleen op dit toestel." : "Alles is opgeslagen."),
    failed > 0 && h("button.primary", { type: "button", onclick: () => queue.retry() }, "Opnieuw proberen"),
    !failed && last && h("button.primary", { type: "button", "data-focus": "undo", onclick: undoLast }, "Maak ongedaan: " + last.name));
  if (focus) document.querySelector(`[data-focus="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}
function boot() {
  store = isLocal ? localStore() : remoteStore({ fetchState, send });
  queue = createQueue(store, { onChange: draw, onRejected: (e) => say("Niet opgeslagen. " + e.message) });
  shell(); store.on(draw); store.start(); draw();
}
addEventListener("beforeunload", (e) => { if (queue?.items.length) e.preventDefault(); });
if (isLocal || signedIn()) boot(); else login();
