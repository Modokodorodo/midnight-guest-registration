// Schermweergave: vaste pagina's zonder scrollen, met automatische rotatie.
import { h, $ } from "./dom.js";
import { isLocal } from "./store.js";

export const chunk = (list, size) => {
  const pages = Math.ceil(list.length / size), out = [];
  // Gelijk verdelen, zodat de laatste pagina geen eenzaam kaartje toont.
  for (let i = 0, at = 0; i < pages; i++) { const n = Math.ceil((list.length - at) / (pages - i)); out.push(list.slice(at, at + n)); at += n; }
  return out;
};
export function paginate(menu, capacity, rowCapacity, perPage = 4) {
  const pages = [], lists = [];
  for (const c of menu) {
    if (c.drinks[0].kind === "drink") for (const part of chunk(c.drinks, rowCapacity)) lists.push({ ...c, drinks: part });
    else chunk(c.drinks, c.id === "house-specials" ? 2 : capacity).forEach((d, i, a) => pages.push({ type: "cards", id: c.id, title: c.name, tagline: c.tagline, part: a.length > 1 ? `${i + 1}/${a.length}` : "", drinks: d }));
  }
  chunk(lists, perPage).forEach((group, i, a) => pages.push({ type: "lists", id: "bar", title: group.length === 1 ? group[0].name : "Verder in de bar", tagline: "Gewoon inschenken mag ook.", part: a.length > 1 && group.length > 1 ? `${i + 1}/${a.length}` : "", lists: group }));
  return pages;
}

// Draait de weergave binnen de pagina, los van de rotatie van het toestel. Een
// ingebed venster krijgt zo zijn eigen staande of liggende maat, ook voor recepten.
export function rotateView(degrees) {
  const turn = [90, 180, 270].includes(degrees) ? degrees : 0;
  let frame = $("iframe.turned");
  if (!turn) { frame?.remove(); document.body.classList.remove("hosting"); return; }
  if (!frame) {
    frame = h("iframe.turned", { src: location.pathname + location.search + "&ingebed=1", title: "Barscherm", allow: "fullscreen; screen-wake-lock" });
    document.body.append(frame);
  }
  document.body.classList.add("hosting");
  frame.dataset.turn = turn;
}

export function startKiosk(app, { card, row }) {
  let pages = [], at = 0, timer, paused = false, menu = [], settings = {};
  const stage = h("main.stage"), tabs = h("nav.tabs", { "aria-label": "Pagina's" });
  const progress = h("div.progress", h("i"));
  // Ingebed: het buitenste venster gaat naar volledig scherm, zodat de draaiing blijft.
  const outer = new URLSearchParams(location.search).has("ingebed") ? parent.document : document;
  const full = h("button.kbtn", { type: "button", onclick: () => (outer.fullscreenElement ? outer.exitFullscreen() : outer.documentElement.requestFullscreen?.()) }, "Volledig scherm");
  const qr = h("div.qr", h("img", { src: "./qr.svg", alt: "QR-code naar de mobiele drankkaart" }), h("span", "Kaart op uw telefoon"));
  app.replaceChildren(h("header.kmast", h("h1", "The Midnight ", h("em", "Cocktail"), " Bar", h("span.dot", ".")), h("p", "31.12.2026 — Private Event"), qr), stage,
    h("footer.kfoot", h("button.kbtn", { type: "button", "aria-label": "Vorige pagina", onclick: () => go(at - 1) }, "←"), tabs,
      h("button.kbtn", { type: "button", "aria-label": "Volgende pagina", onclick: () => go(at + 1) }, "→"), full), progress);
  if (!outer.fullscreenEnabled) full.hidden = true;

  const cols = (n, portrait) => (portrait ? (n <= 2 ? 1 : 2) : n <= 2 ? n : n === 4 ? 2 : n <= 6 ? 3 : 4);
  function render(p) {
    const portrait = innerHeight > innerWidth, n = p.type === "cards" ? p.drinks.length : p.lists.length;
    const c = p.type === "cards" ? cols(n, portrait) : portrait ? 1 : Math.min(2, n);
    const body = h("div", { class: p.type === "cards" ? "kcards" : "klists" }, p.type === "cards" ? p.drinks.map((d) => card(d, p.id === "house-specials"))
      : p.lists.map((l) => h("section", h("h3", l.name), h("div.rows", l.drinks.map(row)))));
    body.style.setProperty("--cols", c);
    body.style.setProperty("--rows", Math.ceil(n / c));
    return [h("header", h("h2", p.title, p.part && h("small", p.part)), h("p", p.tagline)), body];
  }
  const fits = () => { const b = stage.lastChild; return b.scrollHeight <= b.clientHeight + 2 && [...b.querySelectorAll(".card-body,.klists>section")].every((x) => x.scrollHeight <= x.clientHeight + 2 && x.scrollWidth <= x.clientWidth); };
  // House Specials blijven samen op één pagina en krimpen mee met een laag venster.
  function place(p) {
    stage.replaceChildren(...render(p));
    if (p.id === "house-specials") for (let k = 0.95; !fits() && k > 0.5; k -= 0.05) stage.lastChild.style.fontSize = k + "em";
    return fits();
  }
  const drawTabs = () => tabs.replaceChildren(...pages.map((p, i) => h("button", { type: "button", "aria-current": i === at ? "page" : null, onclick: () => go(i) }, p.title + (p.part ? " " + p.part.split("/")[0] : ""))));
  // Kaartjes en lijsten krimpen apart, tot alles zonder scrollen past. De
  // tabbladen staan er al bij het meten, want zij bepalen mee de hoogte.
  const LISTS = [[8, 4], [8, 2], [8, 1], [6, 1], [4, 1], [2, 1]];
  function layout() {
    if (!menu.length) { pages = []; stage.replaceChildren(h("div.empty", h("h2", "De bar is even dicht."), h("p", "De organisatie vult aan."))); tabs.replaceChildren(); return; }
    const current = pages[at]?.id;
    for (let cap = 8, l = 0; ;) {
      pages = paginate(menu, cap, ...LISTS[l]); drawTabs();
      const tight = pages.find((p) => (p.type === "lists" ? l < LISTS.length - 1 : cap > 1 && p.id !== "house-specials") && !place(p));
      if (!tight) break;
      if (tight.type === "lists") l++; else cap--;
    }
    const same = pages.findIndex((p) => p.id === current);
    at = pages[at]?.id === current ? at : Math.max(0, same);
    show();
  }
  function show() {
    if (!pages.length) return;
    at = (at + pages.length) % pages.length;
    drawTabs();
    place(pages[at]);
    schedule();
  }
  function schedule() {
    clearTimeout(timer);
    const s = Math.max(5, settings.rotate_seconds || 14), bar = progress.firstChild;
    bar.style.animation = "none"; void bar.offsetWidth;
    if (paused || pages.length < 2) return;
    bar.style.animation = `run ${s}s linear`;
    timer = setTimeout(() => { at++; show(); }, s * 1000);
  }
  const go = (i) => { at = i; show(); };
  let resize; addEventListener("resize", () => { clearTimeout(resize); resize = setTimeout(layout, 150); });

  let lock;
  const wake = async () => { if (document.visibilityState === "visible" && navigator.wakeLock && (!lock || lock.released)) try { lock = await navigator.wakeLock.request("screen"); } catch {} };
  wake(); document.addEventListener("visibilitychange", wake); addEventListener("pointerdown", wake);

  return {
    update(m, s) { menu = m; settings = s; qr.hidden = isLocal || s.show_qr === false; document.fonts.ready.then(layout); },
    pause() { if (!paused) { paused = true; schedule(); } },
    resume(home) { paused = false; if (home) at = 0; show(); },
  };
}
