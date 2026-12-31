// Beschikbaarheidsengine. Pure functies zonder DOM, netwerk of opslag.
// Toestand: { categories, ingredients, recipes, settings }, met dezelfde
// veldnamen als de databasetabellen.
export const OK = "beschikbaar", LOW = "bijna_op", OUT = "op";

export const byId = (list) => new Map(list.map((x) => [x.id, x]));
const bySort = (a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "nl");
const round = (n) => Math.round(n * 100) / 100;

export const isTracked = (ing, settings) =>
  Boolean(settings?.stock_tracking && ing?.tracked && ing.quantity != null);

// Handmatige status en voorraad samen: de slechtste van de twee telt.
export function statusOf(ing, settings) {
  if (!ing || ing.status === OUT) return OUT;
  if (isTracked(ing, settings)) {
    if (Number(ing.quantity) <= 0) return OUT;
    if (ing.low_threshold != null && Number(ing.quantity) <= Number(ing.low_threshold)) return LOW;
  }
  return ing.status;
}

// Hoeveelheid van een vervanger: expliciet op de receptregel, of via de
// omrekening op het ingrediënt. Zonder omrekening is er geen vervanging.
export function alternativeQuantity(line, alt, ing) {
  if (alt.quantity != null) return Number(alt.quantity);
  if (line.quantity == null) return null;
  return ing.conversion != null ? round(Number(line.quantity) * Number(ing.conversion)) : undefined;
}

export function candidates(line, ings) {
  const list = [{ id: line.ingredient_id, quantity: line.quantity ?? null, unit: line.unit ?? null, substitute: false }];
  for (const alt of line.alternatives || []) {
    const ing = ings.get(alt.id);
    if (!ing) continue;
    const quantity = alternativeQuantity(line, alt, ing);
    if (quantity === undefined) continue;
    list.push({ id: alt.id, quantity, unit: alt.unit ?? line.unit ?? null, substitute: true, label: alt.label });
  }
  return list;
}

export function resolveLine(line, ings, settings) {
  const options = [];
  for (const c of candidates(line, ings)) {
    const ing = ings.get(c.id);
    if (statusOf(ing, settings) === OUT) continue;
    if (line.needs_alcohol_free && ing.alcohol_free !== true) continue;
    if (isTracked(ing, settings) && c.quantity != null && c.unit === ing.unit && Number(ing.quantity) < c.quantity) continue;
    options.push({ ...line, ...c, ok: true, label: c.substitute ? c.label || ing.name : line.label || ing.name, ingredient: ing });
  }
  // De eerste keuze telt; `options` laat de gast zelf een ander product kiezen.
  if (options.length) return { ...options[0], options };
  const ing = ings.get(line.ingredient_id);
  return { ...line, id: line.ingredient_id, ok: false, substitute: false, label: line.label || ing?.name || line.ingredient_id, ingredient: ing };
}

export function resolveRecipe(recipe, state, ings = byId(state.ingredients)) {
  const lines = recipe.ingredients.map((l) => resolveLine(l, ings, state.settings));
  const missing = lines.filter((l) => l.required && !l.ok);
  const category = state.categories.find((c) => c.id === recipe.category);
  const hidden = !category || category.hidden === true;
  const canMake = missing.length === 0;
  return {
    ...recipe, lines, missing, hidden, canMake,
    // Aanzetten omzeilt nooit een ontbrekend ingrediënt.
    available: recipe.enabled !== false && !hidden && canMake,
    servings: maxServings(lines, state.settings),
  };
}

// Sap uit één vrucht, in ml. Gemiddelden: vruchten verschillen.
export const JUICE = { lime: 30, lemon: 45 };
// Aantal vruchten, naar boven op een halve, met wat speling (50 ml = 1 citroen).
export const fruits = (id, ml) => (JUICE[id] && ml ? Math.max(0.5, Math.ceil((ml / JUICE[id] - 0.15) * 2) / 2) : null);

// De regel waar de gast kan kiezen tussen citroen, limoen en Pulco.
export const sourLine = (r) => r.lines.find((l) => l.ok && JUICE[l.ingredient_id] && l.unit === "ml" && l.options?.length > 1);
export function withSour(r, id) {
  const line = sourLine(r), pick = line?.options.find((o) => o.id === id);
  return pick ? { ...r, lines: r.lines.map((l) => (l === line ? { ...pick, options: line.options } : l)) } : r;
}

// Aantal porties volgens de gevolgde, verplichte ingrediënten; null = onbekend.
export function maxServings(lines, settings) {
  const need = new Map();
  for (const l of lines) {
    if (!l.required) continue;
    if (!l.ok) return 0;
    if (isTracked(l.ingredient, settings) && l.quantity > 0 && l.unit === l.ingredient.unit) {
      const n = need.get(l.id) || { have: Number(l.ingredient.quantity), use: 0 };
      n.use += Number(l.quantity);
      need.set(l.id, n);
    }
  }
  if (!need.size) return null;
  return Math.min(...[...need.values()].map((n) => Math.floor(n.have / n.use + 1e-9)));
}

// Wat "Cocktail gemaakt" van de gevolgde voorraad afhaalt.
export function consumption(resolved, servings, settings) {
  const total = new Map();
  for (const l of resolved.lines)
    if (l.required && l.ok && isTracked(l.ingredient, settings) && l.quantity > 0 && l.unit === l.ingredient.unit)
      total.set(l.id, round((total.get(l.id) || 0) + l.quantity * servings));
  return [...total].map(([id, amount]) => ({ id, amount }));
}

export function resolveAll(state) {
  const ings = byId(state.ingredients);
  return [...state.recipes].sort(bySort).map((r) => resolveRecipe(r, state, ings));
}

// Alleen categorieën met minstens één beschikbaar drankje.
export function publicMenu(state) {
  const all = resolveAll(state).filter((r) => r.available);
  return [...state.categories].sort(bySort).filter((c) => !c.hidden)
    .map((c) => ({ ...c, drinks: all.filter((r) => r.category === c.id) }))
    .filter((c) => c.drinks.length);
}

export const FLAVOURS = ["fris", "zoet", "zuur", "bitter", "fruitig", "kruidig", "sprankelend", "alcoholvrij"];
export const hasFlavour = (r, f) => (f === "alcoholvrij" ? !r.alcoholic : r.flavours.includes(f));

// House Specials horen ook bij hun soort: de filter Cocktails toont ze mee.
export const inCategory = (r, id) =>
  r.category === id || (r.category === "house-specials" && ((id === "cocktails" && r.kind === "cocktail") || (id === "mocktails" && r.kind === "mocktail")));

export function filterMenu(menu, { category = null, flavour = null } = {}) {
  return menu.map((c) => ({
    ...c,
    drinks: c.drinks.filter((r) => (!category || inCategory(r, category)) && (!flavour || hasFlavour(r, flavour))),
  })).filter((c) => c.drinks.length);
}

export function scaleLine(line, servings) {
  if (line.quantity == null || line.scale === false) return { ...line, scaled: false };
  return { ...line, quantity: round(Number(line.quantity) * servings), scaled: true };
}

export function dependents(id, state) {
  const out = { required: [], alternative: [], optional: [] };
  for (const r of [...state.recipes].sort(bySort)) {
    let kind = null;
    for (const l of r.ingredients) {
      const main = l.ingredient_id === id;
      const alt = (l.alternatives || []).some((a) => a.id === id);
      if (main && l.required) kind = "required";
      else if (alt && l.required && kind !== "required") kind = "alternative";
      else if ((main || alt) && !kind) kind = "optional";
    }
    if (kind) out[kind].push(r);
  }
  return out;
}

export function summary(state) {
  const all = resolveAll(state).filter((r) => r.available);
  const st = state.ingredients.map((i) => statusOf(i, state.settings));
  return {
    cocktails: all.filter((r) => r.kind === "cocktail").length,
    mocktails: all.filter((r) => r.kind === "mocktail").length,
    out: st.filter((s) => s === OUT).length,
    low: st.filter((s) => s === LOW).length,
  };
}

// Stappen mogen {ingredient-id} bevatten (wordt het gebruikte product) en
// beginnen met [ingredient-id] (alleen tonen als dat ingrediënt er is).
export function stepsFor(resolved) {
  const find = (id) => resolved.lines.find((l) => l.ingredient_id === id);
  return resolved.steps.flatMap((s) => {
    const m = s.match(/^\[([\w-]+)\]\s*/);
    if (m && !find(m[1])?.ok) return [];
    return [s.slice(m ? m[0].length : 0).replace(/\{([\w-]+)\}/g, (_, id) => {
      const l = find(id);
      return l ? l.label.replace(/^(Vers|Verse|Bruiswater|Suikersiroop|IJs)/, (x) => x.toLowerCase()) : id;
    })];
  });
}
