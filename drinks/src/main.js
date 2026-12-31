import { h, $ } from "./dom.js";
import { drinkArt, heroSvg } from "./art.js";
import { publicMenu, filterMenu, inCategory, hasFlavour, FLAVOURS } from "./engine.js";
import { publicStore, withMode, isLocal } from "./store.js";
import { recipeView, LEVEL, kindLabel, cap } from "./recipe-view.js";
import { startKiosk, rotateView } from "./kiosk.js";

const app = $("#app"), store = publicStore();
const kiosk = new URLSearchParams(location.search).has("kiosk");
const embedded = new URLSearchParams(location.search).has("ingebed");
let menu = [], seen = "", filters = { category: null, flavour: null }, servings = 1, sour = null, idle;

// ------------------------------------------------------------- kaartonderdelen
export function card(r, big = false) {
  const main = r.lines.filter((l) => l.required && l.ok && !/ice/.test(l.id)).map((l) => l.label);
  return h("a.card", { href: "#" + r.id, "data-id": r.id, class: (big ? "big " : "") + "tone-" + r.tone },
    drinkArt(r),
    h("div.card-body",
      h("div.card-top", h("span.num", r.number || "•"), h("span.badge", { class: r.alcoholic ? "" : "free" }, kindLabel(r))),
      h("h3", r.name), h("p.desc", r.description),
      h("p.ings", main.join(" · ")),
      h("div.meta", h("span.flav", r.flavours.slice(0, 3).join(" / ")), h("span.time", LEVEL[r.difficulty] + " · " + r.minutes + " min"))),
    r.featured && r.category !== "house-specials" && h("span.stamp", "Aanrader"));
}
export function row(r) {
  return h("a.row", { href: "#" + r.id, "data-id": r.id }, drinkArt(r, "row-art"),
    h("span.row-text", h("strong", r.name), h("span", r.description)), !r.alcoholic && ["bier", "wijn-bubbels"].includes(r.category) && h("span.badge.free", "Alcoholvrij"));
}
const chip = (label, on, onclick) => h("button.chip", { type: "button", "aria-pressed": String(on), onclick }, label);

function drawFilters() {
  const all = menu.flatMap((c) => c.drinks);
  const flavours = FLAVOURS.filter((f) => all.some((r) => hasFlavour(r, f) && (!filters.category || inCategory(r, filters.category))));
  const set = (patch) => { Object.assign(filters, patch); draw(true); };
  const nav = $("#filters"), left = nav.firstChild?.scrollLeft || 0, right = nav.lastChild?.scrollLeft || 0;
  nav.replaceChildren(
    h("div.chips", { role: "group", "aria-label": "Categorie" }, chip("Alles", !filters.category, () => set({ category: null })),
      menu.map((c) => chip(c.name, filters.category === c.id, () => set({ category: filters.category === c.id ? null : c.id })))),
    h("div.chips.flavours", { role: "group", "aria-label": "Smaak" }, h("span", "Smaak"),
      flavours.map((f) => chip(cap(f), filters.flavour === f, () => set({ flavour: filters.flavour === f ? null : f })))));
  nav.firstChild.scrollLeft = left; nav.lastChild.scrollLeft = right;
}
function draw(toTop = false) {
  if (filters.category && !menu.some((c) => c.id === filters.category)) filters.category = null;
  drawFilters();
  const shown = filterMenu(menu, filters);
  $("#menu").replaceChildren(...(shown.length ? shown.map((c) => h("section.cat", { "data-category": c.id },
    h("header", h("h2", c.name), h("p", c.tagline)),
    c.drinks[0].kind === "drink" ? h("div.rows", c.drinks.map(row)) : h("div.cards", { class: c.id === "house-specials" ? "specials" : "" }, c.drinks.map((r) => card(r, c.id === "house-specials")))))
    : [h("div.empty", h("h2", menu.length ? "Niets in dit genre." : "De bar is even dicht."),
      h("p", menu.length ? "Deze combinatie staat vanavond niet op de kaart." : "De organisatie vult aan. Probeer het zo meteen opnieuw."),
      menu.length > 0 && h("button.primary", { type: "button", onclick: () => { filters = { category: null, flavour: null }; draw(true); } }, "Toon alles"))]));
  if (toTop) {
    const y = $("#filters").offsetTop;
    if (scrollY > y) scrollTo({ top: y, behavior: "instant" });
  }
}

// ------------------------------------------------------------- receptvenster
const dialog = h("dialog.sheet", { "aria-labelledby": "recipe-title" });
const find = (id) => menu.flatMap((c) => c.drinks).find((r) => r.id === id);
const close = () => { if (location.hash) history.replaceState(null, "", location.pathname + location.search); openFromHash(); };
function openFromHash() {
  const id = decodeURIComponent(location.hash.slice(1)), drink = id && find(id);
  if (!drink) { if (dialog.open) dialog.close(); dialog.replaceChildren(); return; }
  if (dialog.dataset.id !== id || !dialog.open) { servings = 1; sour = null; }
  drawRecipe(drink);
  if (!dialog.open) { dialog.showModal(); dialog.scrollTop = 0; $("h2", dialog).focus({ preventScroll: true }); }
}
function drawRecipe(drink) {
  dialog.dataset.id = drink.id;
  const top = dialog.scrollTop;
  dialog.replaceChildren(recipeView(drink, { servings, sour, onClose: close, onServings: (n) => {
    servings = n; drawRecipe(drink);
    $('.servings [aria-pressed="true"]', dialog).focus({ preventScroll: true });
  }, onSour: (id) => {
    sour = id; drawRecipe(drink);
    $('.sour [aria-pressed="true"]', dialog).focus({ preventScroll: true });
  } }));
  dialog.scrollTop = top;
}
dialog.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
dialog.addEventListener("click", (e) => { if (e.target === dialog) close(); });
addEventListener("hashchange", openFromHash);

let toastTimer;
const toast = h("div.toast", { role: "status" });
function say(text) { toast.textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.textContent = ""; }, 6000); }

// ------------------------------------------------------------- inactiviteit
let display;
const settings = () => store.state.settings;
function touched() {
  clearTimeout(idle);
  display?.pause();
  idle = setTimeout(goHome, Math.max(10, settings().idle_seconds || 90) * 1000);
}
function goHome() {
  close();
  filters = { category: null, flavour: null };
  if (kiosk) display.resume(true); else { draw(); scrollTo({ top: 0 }); }
}
for (const ev of ["pointerdown", "keydown", "wheel", "touchmove"]) addEventListener(ev, touched, { passive: true });

// ------------------------------------------------------------- opbouw
const conn = h("p.conn", { role: "status" });
function drawStatus() {
  conn.textContent = { offline: "Geen verbinding. U ziet de laatst bekende kaart.", "niet-geactiveerd": "De live voorraad is nog niet actief. U ziet de standaardkaart.",
    geweigerd: "De kaart kan niet vernieuwen. U ziet de laatst bekende versie." }[store.status] || "";
}
function shell() {
  app.replaceChildren(
    h("header.mast", h("a.brand", { href: withMode("./") }, h("img", { src: "../favicon.svg", width: 32, height: 32, alt: "" }), "Midnight", h("span", "/"), "Cocktail Bar"), h("span.event", "31 dec 2026")),
    h("div.hero", h("div.hero-text", h("p.eyebrow", h("i"), "Zelfbediening · Kelder"),
      h("h1", "The Midnight", h("br"), h("em", "Cocktail"), " Bar", h("span.dot", ".")),
      h("p.sub", "31.12.2026 — Private Event"),
      h("p.lead", "Kies een drankje, tik erop en volg het recept. De bar vult zichzelf niet aan, maar deze kaart weet wel precies wat er nog is.")),
      Object.assign(h("div.hero-art"), { innerHTML: heroSvg() })),
    h("nav.filters", { id: "filters", "aria-label": "Filter de kaart" }), h("main", { id: "menu" }),
    h("footer", h("span", "Afdeling Vloeibare Zaken"), h("span", "Meten, mixen, afspoelen. Drink een glas water tussendoor.")));
  document.body.append(dialog, toast, conn);
}
function update() {
  drawStatus();
  if (!store.state) return;
  menu = publicMenu(store.state);
  const now = JSON.stringify([menu, store.state.settings]);
  if (now === seen) return;
  seen = now;
  const openId = dialog.open && dialog.dataset.id;
  if (openId && !find(openId)) { say("Dit drankje is net op. Kies gerust iets anders."); close(); }
  else if (openId) drawRecipe(find(openId));
  if (kiosk) { if (!embedded) rotateView(settings().kiosk_rotation); display.update(menu, settings()); } else draw();
}
if (kiosk) { document.body.classList.add("kiosk"); display = startKiosk(app, { card, row }); document.body.append(dialog, toast, conn); }
else shell();
store.on(update);
store.start();
if (location.hash) openFromHash();
if (isLocal) document.body.dataset.mode = "lokaal";
