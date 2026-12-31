// A3-kaart. Zoekt de grootste letter waarbij alles op het blad past.
import { h, $, put } from "./dom.js";
import { drinkArt, heroSvg, GLASSES } from "./art.js";
import { publicMenu, stepsFor } from "./engine.js";
import { publicStore, withMode } from "./store.js";
import { kindLabel } from "./recipe-view.js";
import { amount } from "./dom.js";
import { chunk } from "./kiosk.js";

const app = $("#app"), store = publicStore(), KEY = "bar.print.v1";
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
let mode = new URLSearchParams(location.search).get("versie") === "recepten" ? "recepten" : saved.mode || "compact", picks = saved.picks || {}, seen = "";
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ mode, picks })); } catch {} };
const chosen = (r) => picks[r.id] ?? r.print;
const visibleLines = (r) => r.lines.filter((l) => l.ok);

function item(r) {
  const lines = visibleLines(r), art = drinkArt(r, "p-art");
  if (r.kind === "drink") return h("article.p-item.p-plain", art, h("div", h("h3", r.name), h("p.p-desc", r.description)));
  const head = h("div.p-top", r.number && h("span.num", r.number), h("span", kindLabel(r)));
  if (mode === "compact") return h("article.p-item", { "data-id": r.id }, art, h("div", head, h("h3", r.name), h("p.p-ings", lines.filter((l) => l.required && !/ice/.test(l.id)).map((l) => l.label).join(" · ")), h("p.p-desc", r.description)));
  return h("article.p-item", { "data-id": r.id }, art, h("div", head, h("h3", r.name),
    h("ul", lines.map((l) => h("li", h("b", l.quantity != null ? amount(l) : l.required ? "" : "mag ook"), h("span", l.label + (l.quantity == null && l.unit ? ", " + l.unit : ""))))),
    h("ol", stepsFor(r).map((s) => h("li", s))), h("p.p-glass", GLASSES[r.glass] + " · " + r.minutes + " min")));
}
function sheet(groups, n, total) {
  return h("section.a3", { class: mode }, h("header.p-head", h("div", h("p.p-over", mode === "compact" ? "Zelfbediening · Kelder" : "Recepten per glas"), h("h1", "The Midnight", h("br"), h("em", "Cocktail"), " Bar", h("span.dot", ".")), h("p.p-sub", "31.12.2026 — Private Event")), Object.assign(h("div.p-hero"), { innerHTML: heroSvg() })),
    h("div.p-body", groups.map(([name, list]) => h("section", h("h2", name), h("div.p-grid", { style: list.length === 1 ? "--pc:1" : null }, list.map(item))))),
    h("footer.p-foot", h("span", "Afdeling Vloeibare Zaken"), h("span", mode === "compact" ? "Meten, mixen, afspoelen." : "Nooit bruisende dranken shaken."), total > 1 && h("span", `${n}/${total}`)));
}
const fits = (el) => { const b = el.querySelector(".p-body"); return b.scrollHeight <= b.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1; };
function fit(el) {
  let lo = 0.62, hi = 1.7;
  const set = (k) => el.style.setProperty("--k", k);
  set(lo); if (!fits(el)) return false;
  for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2; set(mid); if (fits(el)) lo = mid; else hi = mid; }
  set(lo - 0.004); return true;
}
function drawSheets(menu) {
  const out = $("#sheets"), list = menu.flatMap((c) => c.drinks.filter(chosen).map((r) => [c.name, r]));
  if (!list.length) { out.replaceChildren(h("p.loading", "Kies links minstens één drankje.")); return; }
  // Alles op één blad als dat leesbaar blijft, anders gelijk verdeeld over meer bladen.
  for (let pages = 1; pages <= list.length; pages++) {
    const parts = chunk(list, Math.ceil(list.length / pages));
    const sheets = parts.map((p, i) => {
      const groups = new Map(); for (const [c, r] of p) groups.set(c, [...(groups.get(c) || []), r]);
      return sheet([...groups], i + 1, parts.length);
    });
    out.replaceChildren(...sheets);
    if (sheets.map(fit).every(Boolean)) break;
  }
  scale();
}
function scale() { const w = $("#sheets"); w.style.setProperty("--zoom", Math.min(1, (w.clientWidth - 24) / (297 * 96 / 25.4))); }
function draw() {
  if (!store.state) return;
  const menu = publicMenu(store.state), now = JSON.stringify(menu);
  if (now === seen) return; seen = now; render(menu);
}
function render(menu) {
  const set = (m) => { mode = m; keep(); render(menu); };
  put($("#panel"), h("a.link", { href: withMode("../") }, "← Naar de kaart"), h("h1", "A3-kaart"),
    h("div.seg2", { role: "group", "aria-label": "Versie" }, [["compact", "Compacte kaart"], ["recepten", "Receptenblad"]].map(([id, l]) => h("button", { type: "button", "aria-pressed": String(mode === id), onclick: () => set(id) }, l))),
    h("button.primary", { type: "button", onclick: () => print() }, "Afdrukken"), h("p.hint", "Kies A3, staand, zonder marges en met achtergrondafbeeldingen."),
    menu.map((c) => h("fieldset", h("legend", c.name), c.drinks.map((r) => h("label.pick", h("input", { type: "checkbox", checked: Boolean(chosen(r)), onchange: (e) => { picks[r.id] = e.target.checked; keep(); drawSheets(menu); } }), r.name)))),
    h("button.secondary", { type: "button", onclick: () => { picks = {}; keep(); render(menu); } }, "Standaardselectie"));
  drawSheets(menu);
}
app.replaceChildren(h("aside", { id: "panel" }), h("main", { id: "sheets" }));
addEventListener("resize", scale);
await Promise.all(["800 20px 'Helvetica Neue'", "italic 20px 'Instrument Serif'", "400 20px 'IBM Plex Mono'", "600 20px 'IBM Plex Mono'"].map((f) => document.fonts.load(f)));
store.on(draw); store.start();
