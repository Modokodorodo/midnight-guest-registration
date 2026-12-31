import { h, amount } from "./dom.js";
import { drinkArt, GLASSES } from "./art.js";
import { scaleLine, stepsFor } from "./engine.js";

export const LEVEL = ["", "Makkelijk", "Gemiddeld", "Voor gevorderden"];
export const kindLabel = (r) => (r.alcoholic ? "Met alcohol" : "Alcoholvrij");
export const cap = (s) => s[0].toUpperCase() + s.slice(1);
const spoken = { shake: "shaken", muddle: "muddelen", build: "in het glas", serve: "schenken" };

// Vensterinhoud voor één drankje. `drink` komt uit resolveRecipe().
export function recipeView(drink, { servings = 1, onServings, onClose }) {
  const mixed = drink.kind !== "drink";
  const lines = drink.lines.filter((l) => l.ok);
  const main = lines.filter((l) => l.required), extra = lines.filter((l) => !l.required);
  const allergens = [...new Set(lines.flatMap((l) => l.ingredient.allergens))];
  const unverified = [...new Set(lines.filter((l) => !l.ingredient.allergens_verified).map((l) => l.ingredient.name))];
  const row = (l) => {
    const s = scaleLine(l, servings);
    const isIce = /ice/.test(l.id);
    return h("li", h("b", l.quantity == null ? (isIce ? "royaal" : l.required ? "" : "naar wens") : amount(s)),
      h("span", l.label, l.substitute && h("small", "Vervangt " + l.original), l.quantity == null && !isIce && l.unit && h("small", cap(l.unit)),
        servings > 1 && !s.scaled && h("small", "Per glas")));
  };
  const names = Object.fromEntries(drink.ingredients.map((l) => [l.ingredient_id, l.label]));
  lines.forEach((l) => { l.original = (names[l.ingredient_id] || "het origineel").toLowerCase(); });
  return h("article.recipe", { class: "tone-" + drink.tone },
    h("button.close", { type: "button", onclick: onClose, "aria-label": "Sluit recept" }, "Sluiten", h("i", { "aria-hidden": "true" }, "×")),
    h("div.recipe-art", drinkArt(drink), drink.number && h("span.num", drink.number)),
    h("div.recipe-body",
      h("p.eyebrow", kindLabel(drink) + (drink.flavours.length ? " · " + drink.flavours.join(", ") : "")),
      h("h2", { id: "recipe-title", tabindex: "-1" }, drink.name),
      h("p.lead", drink.description),
      mixed && h("dl.facts",
        [["Glas", GLASSES[drink.glass]], ["Techniek", cap(spoken[drink.method])], ["Niveau", LEVEL[drink.difficulty]], ["Tijd", "± " + drink.minutes + " min"]]
          .map(([a, b]) => h("div", h("dt", a), h("dd", b)))),
      mixed && h("div.servings", { role: "group", "aria-label": "Aantal cocktails" }, h("span", "Ik maak er"),
        [1, 2, 4].map((n) => h("button", { type: "button", "aria-pressed": String(n === servings), onclick: () => onServings(n) }, n))),
      h("div.columns",
        h("section", h("h3", mixed ? "Dit hebt u nodig" : "In het glas"), h("ul.lines", main.map(row)),
          extra.length > 0 && [h("h4", "Mag ook"), h("ul.lines", extra.map(row))],
          drink.equipment.length > 0 && h("p.note", h("b", "Materiaal "), drink.equipment.join(", ")),
          drink.ice && h("p.note", h("b", "IJs "), drink.ice)),
        h("section", h("h3", mixed ? "Zo maakt u het" : "Zo schenkt u het"),
          h("ol.steps", stepsFor(drink).map((s) => h("li", s))),
          servings === 4 && drink.method === "shake" && h("p.tip", "Vier tegelijk? Shake twee keer per twee, anders sluit de shaker niet."),
          drink.tip && h("p.tip", drink.tip))),
      h("p.allergens", h("b", "Allergenen "), allergens.length ? allergens.join(", ") + "." : "geen bekend uit onze productgegevens.",
        unverified.length > 0 && " Nog niet op het etiket nagekeken: " + unverified.join(", ") + ". Twijfelt u? Kijk op de fles of vraag het aan de bar.")));
}
