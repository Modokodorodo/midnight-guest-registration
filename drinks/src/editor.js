// Formulieren voor recepten en ingrediënten.
import { h, uuid } from "./dom.js";
import { FLAVOURS } from "./engine.js";
import { GLASSES } from "./art.js";
import { ingredientCategories } from "./data.js";
import { LEVEL } from "./recipe-view.js";

const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "drankje";
const uniqueId = (name, list) => { const base = slug(name); let id = base, n = 2; while (list.some((x) => x.id === id)) id = base + "-" + n++; return id; };
const field = (label, input, hint) => h("label.field", h("span", label), input, hint && h("small", hint));
const text = (value, props = {}) => h("input", { type: "text", value: value ?? "", ...props });
const number = (value, props = {}) => h("input", { type: "number", inputmode: "decimal", min: 0, step: "any", value: value ?? "", ...props });
const select = (options, value) => { const s = h("select", options.map(([v, l]) => h("option", { value: v }, l))); s.value = value ?? options[0][0]; return s; };
const check = (label, on) => { const input = h("input", { type: "checkbox", checked: Boolean(on) }); return { input, node: h("label.check", input, h("span", label)) }; };
const nr = (input) => (input.value === "" ? null : Number(input.value));

function modal(title, body, onSave) {
  const error = h("p.error", { role: "alert" });
  const box = h("dialog.editor", { "aria-label": title });
  const form = h("form", { onsubmit: (e) => { e.preventDefault(); const problem = onSave(); if (problem) { error.textContent = problem; error.scrollIntoView({ block: "center" }); } else box.close(); } },
    h("header", h("h2", title), h("button.secondary", { type: "button", onclick: () => box.close() }, "Annuleren")), body, error, h("button.primary.wide", "Bewaren"));
  box.append(form); document.body.append(box);
  box.addEventListener("close", () => box.remove());
  box.showModal();
}

export function editIngredient(ing, state, queue) {
  const name = text(ing?.name, { required: true, maxlength: 120 }), category = select(ingredientCategories, ing?.category);
  const unit = text(ing?.unit, { placeholder: "ml, stuk…" }), start = number(ing?.start_quantity), low = number(ing?.low_threshold);
  const tracked = check("Hoeveelheid opvolgen", ing?.tracked), free = check("Alcoholvrij, nagekeken op het etiket", ing?.alcohol_free === true);
  const conversion = number(ing?.conversion), allergens = text(ing?.allergens.join(", ")), verified = check("Allergenen nagekeken op het etiket", ing?.allergens_verified);
  const note = text(ing?.note);
  modal(ing ? "Ingrediënt bewerken" : "Nieuw ingrediënt", [
    field("Naam", name), field("Categorie", category), field("Allergenen", allergens, "Gescheiden door komma's."), verified.node, free.node,
    h("fieldset", h("legend", "Voorraad"), tracked.node, h("div.grid3", field("Eenheid", unit), field("Beginvoorraad", start), field("Bijna op vanaf", low)), ing && h("small", "De huidige hoeveelheid past u aan bij Voorraad, met Bijvullen of Telling.")),
    field("Omrekening als vervanger", conversion, "Hoeveel van dit product vervangt 1 eenheid van het origineel? Leeg betekent: niet automatisch vervangen."), field("Notitie voor de organisatie", note),
  ], () => {
    if (tracked.input.checked && (!unit.value.trim() || (nr(start) == null && ing?.quantity == null))) return "Vul een eenheid en beginvoorraad in om de hoeveelheid op te volgen.";
    const row = { name: name.value.trim(), category: category.value, unit: unit.value.trim() || null, start_quantity: nr(start), low_threshold: nr(low), conversion: nr(conversion) || null,
      allergens: allergens.value.split(",").map((s) => s.trim()).filter(Boolean), allergens_verified: verified.input.checked, alcohol_free: free.input.checked ? true : ing?.alcohol_free === true ? null : ing?.alcohol_free ?? null, note: note.value.trim() };
    if (!row.name) return "Vul een naam in.";
    if (ing) {
      if (tracked.input.checked && ing.quantity == null) return void queue.add({ type: "patch", table: "ingredients", id: ing.id, patch: row }).then((ok) => ok && queue.add({ type: "stock", id: ing.id, kind: "set", amount: row.start_quantity, request: uuid() }));
      queue.add({ type: "patch", table: "ingredients", id: ing.id, patch: { ...row, tracked: tracked.input.checked } });
    } else queue.add({ type: "ingredient", ingredient: { id: uniqueId(row.name, state.ingredients), sort: Math.max(0, ...state.ingredients.map((i) => i.sort)) + 10, status: "beschikbaar", default_status: "beschikbaar", confirmed: true, tracked: tracked.input.checked, quantity: row.start_quantity, ...row } });
  });
}

const KINDS = [["cocktail", "Cocktail"], ["mocktail", "Mocktail"], ["drink", "Drank zonder recept"]];
const METHODS = [["build", "In het glas"], ["shake", "Shaken"], ["muddle", "Muddelen"], ["serve", "Schenken"]];
const EQUIPMENT = { build: ["Maatbeker", "Barlepel"], shake: ["Shaker", "Maatbeker", "Zeefje"], muddle: ["Stamper", "Maatbeker", "Barlepel"], serve: [] };
const TONES = [["red", "Vermiljoen"], ["olive", "Olijfgroen"], ["gold", "Mosterd"]];
const ART = [["ice", "IJs"], ["bubbles", "Bubbels"], ["foam", "Schuim"], ["lemon", "Citroen"], ["lime", "Limoen"], ["orange", "Sinaasappel"], ["mint", "Munt"], ["cherry", "Kers"], ["ginger", "Gember"]];

export function editRecipe(r, state, queue) {
  const cats = [...state.categories].sort((a, b) => a.sort - b.sort).map((c) => [c.id, c.name]);
  const ings = [...state.ingredients].sort((a, b) => a.name.localeCompare(b.name, "nl")).map((i) => [i.id, i.name]);
  const name = text(r?.name, { required: true, maxlength: 120 }), num = text(r?.number, { maxlength: 6 }), category = select(cats, r?.category || "cocktails"), kind = select(KINDS, r?.kind);
  const desc = h("textarea", { rows: 2, value: r?.description || "" }), alcoholic = check("Bevat alcohol", r ? r.alcoholic : true);
  const flavours = [...new Set([...FLAVOURS.slice(0, -1), ...(r?.flavours || [])])].map((f) => [f, check(f, r?.flavours.includes(f))]);
  const glass = select(Object.entries(GLASSES), r?.glass), method = select(METHODS, r?.method), level = select([1, 2, 3].map((n) => [String(n), LEVEL[n]]), String(r?.difficulty || 1)), minutes = number(r?.minutes || 3, { min: 1, max: 60, step: 1, required: true });
  const colour = h("input", { type: "color", value: r?.colour || "#e5b94f" }), tone = select(TONES, r?.tone), art = [...new Map([...ART, ...(r?.art || []).map((a) => [a, ART.find(([k]) => k === a)?.[1] || a])])].map(([k, l]) => [k, check(l, r?.art.includes(k))]);
  const steps = h("textarea", { rows: 6, value: (r?.steps || []).join("\n"), required: true }), ice = text(r?.ice), tip = text(r?.tip);
  const featured = check("Aanrader", r?.featured), print = check("Standaard op de A3-kaart", r?.print);
  const list = h("div.lines-edit"), rows = [];
  const addLine = (l) => {
    const id = select(ings, l?.ingredient_id), q = number(l?.quantity, { "aria-label": "Hoeveelheid", placeholder: "—" }), unit = text(l ? l.unit : "ml", { "aria-label": "Eenheid", placeholder: "ml" }), req = check("Verplicht", l ? l.required : true), scale = check("Vermenigvuldigen per glas", l ? l.scale : true);
    const label = text(l?.label, { "aria-label": "Naam in recept", placeholder: "Naam in het recept (optioneel)" }), alt = select([["", "Geen vervanger"], ...ings], l?.alternatives?.[0]?.id || ""), altQ = number(l?.alternatives?.[0]?.quantity, { "aria-label": "Hoeveelheid vervanger", placeholder: "via omrekening" });
    id.setAttribute("aria-label", "Ingrediënt"); alt.setAttribute("aria-label", "Vervanger");
    const item = { read: () => ({ ingredient_id: id.value, quantity: nr(q) || null, unit: unit.value.trim() || null, required: req.input.checked, label: label.value.trim() || null, scale: scale.input.checked, needs_alcohol_free: l?.needs_alcohol_free || false,
      alternatives: alt.value ? [{ ...(l?.alternatives?.[0]?.id === alt.value ? l.alternatives[0] : {}), id: alt.value, ...(altQ.value === "" ? { quantity: null } : { quantity: nr(altQ) }) }, ...(l?.alternatives || []).slice(1)] : [] }) };
    const node = h("div.line-edit", h("div.line-main", id, q, unit, h("button.link", { type: "button", "aria-label": "Verwijder ingrediënt", onclick: () => { rows.splice(rows.indexOf(item), 1); node.remove(); } }, "×")),
      h("details", h("summary", "Opties"), label, h("div.checks", req.node, scale.node), h("div.line-alt", alt, altQ)));
    rows.push(item); list.append(node);
  };
  (r?.ingredients || [null]).forEach(addLine);
  modal(r ? r.name + " bewerken" : "Nieuw drankje", [
    field("Naam", name), h("div.grid2", field("Categorie", category), field("Soort", kind)), field("Beschrijving", desc), alcoholic.node,
    h("fieldset", h("legend", "Ingrediënten per portie"), list, h("button.secondary", { type: "button", onclick: () => addLine(null) }, "Regel toevoegen")),
    field("Bereiding", steps, "Eén stap per regel. Bruisende dranken nooit mee shaken."),
    h("fieldset", h("legend", "Smaak"), h("div.checks", flavours.map(([, c]) => c.node))),
    h("div.grid2", field("Glas", glass), field("Techniek", method), field("Niveau", level), field("Minuten", minutes)), field("IJs", ice), field("Tip", tip),
    h("fieldset", h("legend", "Illustratie"), h("div.grid3", field("Kleur drankje", colour), field("Achtergrond", tone), field("Nummer", num)), h("div.checks", art.map(([, c]) => c.node))),
    h("div.checks", featured.node, print.node),
  ], () => {
    if (!name.value.trim()) return "Vul een naam in.";
    if (!rows.length) return "Voeg minstens één ingrediënt toe.";
    const lines = rows.map((x) => x.read());
    if (new Set(lines.map((l) => l.ingredient_id + l.required)).size !== lines.length) return "Een ingrediënt staat er dubbel in.";
    queue.add({ type: "recipe", recipe: { id: r?.id || uniqueId(name.value, state.recipes), number: num.value.trim(), name: name.value.trim(), category: category.value, kind: kind.value, description: desc.value.trim(),
      flavours: flavours.filter(([, c]) => c.input.checked).map(([f]) => f), alcoholic: alcoholic.input.checked, glass: glass.value, colour: colour.value, tone: tone.value, art: art.filter(([, c]) => c.input.checked).map(([k]) => k),
      method: method.value, difficulty: Number(level.value), minutes: Math.min(60, Math.max(1, Math.round(nr(minutes) || 1))), equipment: r && r.method === method.value ? r.equipment : EQUIPMENT[method.value], ice: ice.value.trim(), tip: tip.value.trim(),
      steps: steps.value.split("\n").map((s) => s.trim()).filter(Boolean), enabled: r ? r.enabled : true, featured: featured.input.checked, print: print.input.checked,
      sort: r?.sort ?? Math.max(0, ...state.recipes.map((x) => x.sort)) + 10, ingredients: lines } });
  });
}
