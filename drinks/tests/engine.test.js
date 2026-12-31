import { test } from "node:test";
import assert from "node:assert/strict";
import { defaults } from "../src/data.js";
import * as e from "../src/engine.js";
const make = (statuses = {}, change = () => {}) => { const s = defaults(); for (const [id, v] of Object.entries(statuses)) Object.assign(s.ingredients.find((i) => i.id === id), typeof v === "string" ? { status: v } : v); change(s); return s; };
const ids = (s) => e.publicMenu(s).flatMap((c) => c.drinks.map((d) => d.id));
const get = (s, id) => e.resolveAll(s).find((r) => r.id === id);
const lost = (s) => ids(make()).filter((x) => !ids(s).includes(x)).sort();

test("gin, munt en cava op: precies de juiste drankjes verdwijnen", () => {
  assert.deepEqual(lost(make({ gin: "op" })), ["french-75", "gimlet", "gin-agrum", "gin-fizz", "gin-tonic", "midnight-sunset"]);
  assert.deepEqual(lost(make({ mint: "op" })), ["midnight-lime", "mojito", "virgin-mojito"]);
  assert.deepEqual(lost(make({ cava: "op" })), ["aperol-spritz", "french-75", "limoncello-spritz", "wijn-cava"]);
  assert.deepEqual(lost(make({ gin: "bijna_op" })), []);
});
test("optionele ingrediënten blokkeren niets en hun stap valt weg", () => {
  assert.ok(e.stepsFor(get(make(), "limoncello-spritz")).some((x) => x.includes("munt")));
  assert.ok(!e.stepsFor(get(make({ mint: "op" }), "limoncello-spritz")).some((x) => x.includes("munt")));
});
test("zuur: citroen, limoen en Pulco vervangen elkaar, met aangepaste hoeveelheid", () => {
  assert.ok(!ids(make({ lime: "op", lemon: "op", "pulco-lime": { conversion: null } })).includes("gimlet"));
  assert.equal(get(make({ lime: "op", "pulco-lime": "op" }), "gimlet").lines[1].label, "Vers citroensap");
  const a = get(make(), "amaretto-sour"), p = e.withSour(a, "pulco-lime");
  assert.deepEqual(e.sourLine(a).options.map((o) => [o.id, o.quantity]), [["lemon", 50], ["lime", 50], ["pulco-lime", 50]]);
  assert.ok(e.stepsFor(p)[0].includes("Pulco limoen") && e.stepsFor(a)[0].includes("vers citroensap")); assert.equal(e.withSour(a, "gin"), a);
  assert.equal(e.sourLine(get(make(), "gin-tonic")), undefined);
  assert.deepEqual([["lime", 30], ["lime", 25], ["lime", 15], ["lime", 50], ["lemon", 50], ["lemon", 200]].map((x) => e.fruits(...x)), [1, 1, 0.5, 2, 1, 4.5]);
  const s = make({ lime: "op", "pulco-lime": { conversion: 0.8 } }), g = get(s, "gimlet");
  assert.ok(g.available); assert.equal(g.lines[1].quantity, 20); assert.equal(g.lines[1].id, "pulco-lime");
  assert.ok(e.stepsFor(g)[0].includes("Pulco limoen"));
  assert.ok(!ids(make({ lime: "op", "pulco-lime": { status: "op" }, lemon: "op" })).includes("gimlet"));
  assert.equal(e.resolveLine({ ingredient_id: "lime", quantity: 10, unit: "ml", required: true, alternatives: [{ id: "pulco-lime", quantity: 7 }] }, e.byId(make({ lime: "op" }).ingredients), {}).quantity, 7);
});
test("ijs: blokjes en crushed ice vervangen elkaar", () => {
  assert.equal(get(make({ "crushed-ice": "op" }), "mojito").lines.at(-1).id, "ice-cubes");
  assert.ok(!ids(make({ "crushed-ice": "op", "ice-cubes": "op" })).includes("mojito"));
});
test("handmatig uitzetten, en aanzetten omzeilt geen tekort", () => {
  assert.deepEqual(lost(make({}, (s) => { s.recipes.find((r) => r.id === "daiquiri").enabled = false; })), ["daiquiri"]);
  assert.equal(get(make({ gin: "op" }, (s) => { s.recipes.find((r) => r.id === "gimlet").enabled = true; }), "gimlet").available, false);
});
test("verborgen en lege categorieën verdwijnen", () => {
  assert.ok(!e.publicMenu(make({}, (s) => { s.categories.find((c) => c.id === "bier").hidden = true; })).some((c) => c.id === "bier"));
  assert.ok(!e.publicMenu(make({ coffee: "op" })).some((c) => c.id === "koffie-thee"));
});
test("voorraad: 225 ml amaretto is drie Amaretto Sours", () => {
  const on = (s) => { s.settings.stock_tracking = true; };
  assert.equal(get(make({ amaretto: { quantity: 225 } }, on), "amaretto-sour").servings, 3);
  assert.equal(get(make({ amaretto: { quantity: 225 }, "sugar-syrup": { quantity: 15 } }, on), "amaretto-sour").servings, 1);
  assert.equal(get(make({ amaretto: { quantity: 74 } }, on), "amaretto-sour").available, false);
  assert.equal(get(make({ amaretto: { quantity: 0 } }), "amaretto-sour").available, true);
  assert.equal(e.statusOf(make({ gin: { quantity: 150 } }, on).ingredients[0], { stock_tracking: true }), "bijna_op");
  assert.deepEqual(e.consumption(get(make({}, on), "gin-tonic"), 2, { stock_tracking: true }), [{ id: "gin", amount: 100 }, { id: "tonic", amount: 300 }]);
});
test("vermenigvuldigen laat ijs en garnituur met rust", () => {
  const m = get(make(), "mojito").lines.map((l) => e.scaleLine(l, 4));
  assert.deepEqual(m.map((l) => l.quantity), [200, 100, 60, 32, 240, null]);
  assert.equal(m.at(-1).scaled, false);
});
test("schuimdruppels in een mocktail alleen als ze alcoholvrij zijn", () => {
  const foam = (s) => get(s, "lemon-sour").lines.find((l) => l.ingredient_id === "foam-drops").ok;
  assert.equal(foam(make()), false); assert.equal(foam(make({ "foam-drops": { alcohol_free: true } })), true); assert.ok(get(make(), "lemon-sour").available);
});
test("startkaart: niets onbevestigd, geen appel, twaalf drankjes op A3, geen bruis in de shaker", () => {
  const s = make(); assert.equal(e.summary(s).cocktails, 20); assert.equal(e.summary(s).mocktails, 7);
  assert.ok(s.ingredients.filter((i) => !i.confirmed).every((i) => i.status === "op"));
  assert.ok(!s.recipes.some((r) => r.ingredients.some((l) => l.ingredient_id === "apple")));
  assert.equal(s.recipes.filter((r) => r.print).length, 12);
  for (const r of s.recipes.filter((x) => x.method === "shake")) { const first = r.steps.slice(0, r.steps.findIndex((x) => x.startsWith("Zeef"))).join(" "); assert.ok(!/bruiswater|cava|tonic/i.test(first), r.id); }
});
