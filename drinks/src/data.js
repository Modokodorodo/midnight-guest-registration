// Startgegevens voor de drankkaart. Bron voor lokale modus, tests en de
// Supabase-migraties (005 en later; de databasetest vergelijkt). Hoeveelheden zijn per portie.
const cat = (id, name, tagline, sort) => ({ id, name, tagline, sort, hidden: false });
export const categories = [
  cat("house-specials", "House Specials", "De directie staat hier persoonlijk achter.", 10),
  cat("cocktails", "Cocktails", "Shaken, geroerd en grondig geëvalueerd.", 20),
  cat("mocktails", "Mocktails", "Evenveel stijl. Morgen geen spijt.", 30),
  cat("bier", "Bier", "Openen, schenken, zwijgen.", 40),
  cat("wijn-bubbels", "Wijn & Bubbels", "Voor wie graag aan een glas ruikt.", 50),
  cat("frisdranken", "Frisdranken", "Koel, betrouwbaar, onderschat.", 60),
  cat("koffie-thee", "Koffie & Thee", "Voor wie middernacht wil halen.", 70),
];

export const ingredientCategories = [
  ["sterke-drank", "Sterke drank"], ["likeuren", "Likeuren"], ["bier", "Bier"], ["wijn", "Wijn"],
  ["bubbels", "Bubbels"], ["frisdranken", "Frisdranken"], ["fruitsappen", "Fruitsappen"],
  ["citrusfruit", "Citrusfruit"], ["verse-kruiden", "Verse kruiden"], ["siropen", "Siropen"],
  ["garnituren", "Garnituren"], ["ijs", "IJs"], ["overige", "Overige ingrediënten"],
];

// ing(id, naam, categorie, { q: startvoorraad, unit, low }, extra)
let n = 0;
const ing = (id, name, category, { q = null, unit = null, low = null } = {}, extra = {}) => ({
  id, name, category, sort: (n += 10), status: "beschikbaar", default_status: "beschikbaar", confirmed: true,
  tracked: q != null, quantity: q, start_quantity: q, unit, low_threshold: low,
  conversion: null, alcohol_free: null, allergens: [], allergens_verified: false, note: "", ...extra,
});
const todo = { status: "op", default_status: "op", confirmed: false };
const none = { allergens_verified: true };
const gluten = { allergens: ["gluten (gerst)"] }, sulfite = { allergens: ["sulfieten"] };
export const ingredients = [
  ing("gin", "MG London Dry Gin", "sterke-drank", { q: 700, unit: "ml", low: 150 }),
  ing("white-rum", "Bacardi Carta Blanca", "sterke-drank", { q: 700, unit: "ml", low: 150 }),
  ing("aperol", "Aperol", "likeuren", { q: 1000, unit: "ml", low: 180 }),
  ing("amaretto", "Disaronno Amaretto", "likeuren", { q: 700, unit: "ml", low: 180 }),
  ing("limoncello", "Limoncello", "likeuren", { q: 700, unit: "ml", low: 180 }),
  ing("stella", "Stella Artois", "bier", { q: 24, unit: "stuk", low: 4 }, gluten),
  ing("magma", "Troubadour Magma", "bier", { q: 8, unit: "stuk", low: 2 }, gluten),
  ing("orval", "Orval", "bier", { q: 12, unit: "stuk", low: 3 }, gluten),
  ing("hivernale", "Rochehaut Hivern'Ale", "bier", { q: 4, unit: "stuk", low: 1 }, gluten),
  ing("beer-alcohol-free", "Alcoholvrij bier", "bier", {}, { ...todo, ...gluten }),
  ing("rose-anjou", "Château de Brossay Cabernet d'Anjou", "wijn", { q: 1500, unit: "ml", low: 375 }, sulfite),
  ing("rose-granbeau", "Granbeau Grande Cuvée Rosé", "wijn", { q: 1500, unit: "ml", low: 375 }, sulfite),
  ing("red-roubine", "Les Hauts Rocs La Roubine Rouge", "wijn", { q: 3000, unit: "ml", low: 500 }, sulfite),
  ing("white-wine", "Witte wijn", "wijn", {}, sulfite),
  ing("cava", "Cava", "bubbels", {}, sulfite),
  ing("cola-zero", "Coca-Cola Zero", "frisdranken", { q: 9900, unit: "ml", low: 1320 }),
  ing("sprite-zero", "Sprite Zero", "frisdranken", { q: 3960, unit: "ml", low: 660 }),
  ing("agrum", "Schweppes Agrum", "frisdranken", { q: 5280, unit: "ml", low: 660 }),
  ing("tonic", "Tonic", "frisdranken", { q: 6000, unit: "ml", low: 1000 }),
  ing("sparkling-water", "Bruiswater", "frisdranken", { q: 4500, unit: "ml", low: 1000 }, none),
  ing("still-water", "Plat water", "frisdranken", {}, none),
  ing("orange-juice", "Sinaasappelsap", "fruitsappen"),
  ing("pineapple-juice", "Ananassap", "fruitsappen", {}, todo),
  ing("pulco-lime", "Pulco limoen", "fruitsappen", { q: 700, unit: "ml", low: 100 },
    { conversion: 1, note: "Vervangt vers sap in gelijke hoeveelheid. Bijstellen kan onder Instellingen." }),
  ing("lemon", "Verse citroenen", "citrusfruit", {}, { ...none, conversion: 1 }),
  ing("lime", "Verse limoenen", "citrusfruit", {}, { ...none, conversion: 1 }),
  ing("orange", "Verse sinaasappelen", "citrusfruit", {}, { ...todo, ...none }),
  ing("mint", "Verse munt", "verse-kruiden", {}, { ...none, note: "1 plant" }),
  ing("ginger", "Verse gember", "verse-kruiden", {}, { ...none, note: "148 g" }),
  ing("sugar-syrup", "Rietsuikersiroop", "siropen", { q: 700, unit: "ml", low: 100 }),
  ing("honey", "Honing", "siropen", {}, { note: "500 g" }),
  ing("cherry", "Cocktailkersen", "garnituren", {}, todo),
  ing("apple", "Granny Smith-appels", "garnituren", {}, { ...none, note: "6 stuks. Bewust in geen enkel standaardrecept gebruikt." }),
  ing("ice-cubes", "IJsblokjes", "ijs", {}, none),
  ing("crushed-ice", "Crushed ice", "ijs", {}, none),
  ing("foam-drops", "Cocktailschuimdruppels", "overige", {},
    { note: "Sommige merken bevatten alcohol. Duid 'alcoholvrij' pas aan na controle van het etiket." }),
  ing("bitters", "Angostura bitters", "overige", {}, todo),
  ing("coffee", "Koffie", "overige", {}, none),
  ing("decaf", "Cafeïnevrije koffie", "overige", {}, { ...todo, ...none }),
  ing("tea", "Thee", "overige", {}, todo),
  ing("milk", "Volle melk", "overige", { q: 6000, unit: "ml", low: 500 }, { allergens: ["melk"], allergens_verified: true }),
];

// Receptregels.
const line = (ingredient_id, quantity, unit, extra = {}) => ({
  ingredient_id, quantity, unit, required: true, label: null, scale: true, needs_alcohol_free: false, alternatives: [], ...extra,
});
const ml = (id, q, extra) => line(id, q, "ml", extra);
const lemon = (q) => ml("lemon", q, { label: "Vers citroensap", alternatives: [{ id: "lime", label: "Vers limoensap" }, { id: "pulco-lime" }] });
const lime = (q) => ml("lime", q, { label: "Vers limoensap", alternatives: [{ id: "pulco-lime" }, { id: "lemon", label: "Vers citroensap" }] });
const syrup = (q) => ml("sugar-syrup", q, { label: "Suikersiroop" });
const mint = (q) => line("mint", q, "blaadjes", { label: "Verse muntblaadjes" });
const ice = line("ice-cubes", null, null, { label: "IJsblokjes", scale: false, alternatives: [{ id: "crushed-ice" }] });
const crushed = line("crushed-ice", null, null, { label: "Crushed ice", scale: false, alternatives: [{ id: "ice-cubes" }] });
const foam = line("foam-drops", null, "volgens verpakking", { label: "Schuimdruppels", scale: false });
const garnish = (id, label) => line(id, null, null, { label, required: false, scale: false });

let s = 0;
const drink = (id, number, name, category, kind, description, flavours, look, prep, lines, steps, extra = {}) => ({
  id, number, name, category, kind, description, flavours,
  alcoholic: kind === "cocktail", glass: look[0], colour: look[1], tone: look[2], art: look[3] || [],
  method: prep[0], difficulty: prep[1], minutes: prep[2],
  equipment: prep[0] === "shake" ? ["Shaker", "Maatbeker", "Zeefje"] : prep[0] === "muddle" ? ["Stamper", "Maatbeker", "Barlepel"] : prep[0] === "build" ? ["Maatbeker", "Barlepel"] : [],
  ice: "", tip: "", steps, enabled: true, featured: false, print: false, sort: (s += 10), ingredients: lines, ...extra,
});
const pr = { print: true }, star = { print: true, featured: true };
const iceShake = "Een shaker vol voor het schudden, vers ijs in het glas.";
const iceShakeOnly = "Alleen in de shaker. Serveer zonder ijs.";
const iceFull = "Vul het glas royaal: veel ijs smelt trager.";
const HS = "house-specials", C = "cocktails", M = "mocktails";

export const recipes = [
  drink("midnight-sunset", "01", "Midnight Sunset", HS, "cocktail",
    "Onze signature. Fris, bitterzoet en citrusachtig, met de kleur van de laatste zonsondergang van het jaar.",
    ["fris", "bitter", "zuur"], ["coupe", "#e2602f", "red", ["lemon"]], ["shake", 2, 4],
    [ml("gin", 40), ml("aperol", 30), lemon(20), syrup(10), ice],
    ["Doe de gin, Aperol, {lemon} en {sugar-syrup} in de shaker.", "Vul de shaker met ijs en shake 12 seconden stevig.", "Zeef in een gekoeld coupeglas."],
    { ...star, ice: iceShakeOnly, tip: "Zet uw glas vijf minuten in de diepvries. Het verschil is schaamteloos groot." }),
  drink("amaretto-sour", "02", "Amaretto Sour", C, "cocktail",
    "Amandelsmaak en citroen onder een zacht schuimlaagje. Een dessert met ambitie.",
    ["zoet", "zuur", "romig"], ["rocks", "#d98a2b", "gold", ["foam", "ice", "cherry"]], ["shake", 2, 5],
    [ml("amaretto", 75), lemon(50), syrup(15), foam, line("ice-cubes", 3, "stuk", { label: "IJsblokjes" }), crushed, garnish("cherry", "Cocktailkers")],
    ["Doe de Disaronno, {lemon}, {sugar-syrup} en schuimdruppels in de shaker. Doseer de druppels volgens de verpakking.", "Shake eerst 10 seconden zonder ijs voor het schuim.", "Voeg de ijsblokjes toe en shake nog eens 12 seconden.", "Zeef in een tumbler met crushed ice.", "[cherry] Werk af met een cocktailkers."],
    { ...star, ice: "Drie blokjes per cocktail in de shaker, crushed ice in het glas." }),
  drink("gin-tonic", "03", "Gin-tonic", C, "cocktail", "De klassieker die geen uitleg nodig heeft. Toch krijgt ze er een.",
    ["fris", "bitter", "sprankelend"], ["balloon", "#dfe6d2", "olive", ["ice", "lime", "bubbles"]], ["build", 1, 2],
    [ml("gin", 50), ml("tonic", 150), ice, garnish("lime", "Schijfje limoen")],
    ["Vul het glas met ijs.", "Schenk de gin over het ijs.", "Giet de tonic er traag bij en roer één keer.", "[lime] Werk af met een schijfje limoen."],
    { ...star, ice: iceFull }),
  drink("gin-fizz", "04", "Gin Fizz", C, "cocktail", "Citroen, gin en bubbels. Zo licht dat u er bijna van gaat zweven.",
    ["fris", "zuur", "sprankelend"], ["highball", "#efe3a0", "olive", ["ice", "bubbles", "lemon"]], ["shake", 2, 4],
    [ml("gin", 50), lemon(30), syrup(15), ml("sparkling-water", 60), ice],
    ["Doe de gin, {lemon} en {sugar-syrup} in de shaker.", "Vul met ijs en shake 12 seconden.", "Zeef in een glas met vers ijs.", "Schenk het bruiswater erbovenop. Nooit mee shaken."], { ice: iceShake }),
  drink("gimlet", "05", "Gimlet", C, "cocktail", "Kort, zuur en zelfverzekerd. Gin en limoen zonder omwegen.",
    ["fris", "zuur"], ["coupe", "#cfd98a", "gold", ["lime"]], ["shake", 2, 3],
    [ml("gin", 60), lime(25), syrup(15), ice],
    ["Doe de gin, {lime} en {sugar-syrup} in de shaker.", "Vul met ijs en shake 12 seconden.", "Zeef in een gekoeld coupeglas."], { ice: iceShakeOnly }),
  drink("daiquiri", "06", "Daiquiri", C, "cocktail", "Drie ingrediënten, nul rietjes. De echte, niet die uit de slushmachine.",
    ["fris", "zuur"], ["coupe", "#e9e6b4", "red", ["lime"]], ["shake", 2, 3],
    [ml("white-rum", 60), lime(30), syrup(15), ice],
    ["Doe de rum, {lime} en {sugar-syrup} in de shaker.", "Vul met ijs en shake 12 seconden.", "Zeef in een gekoeld coupeglas."], { ...pr, ice: iceShakeOnly }),
  drink("cuba-libre", "07", "Cuba Libre", C, "cocktail", "Rum-cola die een reis gemaakt heeft.",
    ["zoet", "fris", "sprankelend"], ["highball", "#6b3018", "gold", ["ice", "lime", "bubbles"]], ["build", 1, 2],
    [ml("white-rum", 50), ml("cola-zero", 120), lime(15), ice],
    ["Vul het glas met ijs.", "Schenk de rum en {lime} over het ijs.", "Vul aan met de cola en roer één keer."], { ...pr, ice: iceFull }),
  drink("mojito", "08", "Mojito", C, "cocktail", "Munt, limoen en rum. Vakantie in een glas, eind december.",
    ["fris", "zuur", "kruidig", "sprankelend"], ["highball", "#dbe5b8", "olive", ["ice", "mint", "lime", "bubbles"]], ["muddle", 2, 5],
    [ml("white-rum", 50), lime(25), syrup(15), mint(8), ml("sparkling-water", 60), crushed],
    ["Doe de munt, {lime} en {sugar-syrup} in het glas.", "Druk de munt zacht aan. Kneuzen, niet vermalen.", "Voeg de rum en het ijs toe en roer goed.", "Schenk het bruiswater erbovenop en roer één keer."], { ...star, ice: iceFull }),
  drink("aperol-spritz", "09", "Aperol Spritz", C, "cocktail", "Oranje, bitterzoet en altijd op vakantie.",
    ["bitter", "zoet", "fris", "sprankelend"], ["balloon", "#ee7430", "olive", ["ice", "orange", "bubbles"]], ["build", 1, 2],
    [ml("cava", 90), ml("aperol", 60), ml("sparkling-water", 30), ice, garnish("orange", "Schijfje sinaasappel")],
    ["Vul het glas met ijs.", "Schenk eerst de cava in, daarna de Aperol.", "Werk af met het bruiswater en roer één keer.", "[orange] Voeg een schijfje sinaasappel toe."], { ...star, ice: iceFull }),
  drink("limoncello-spritz", "10", "Limoncello Spritz", C, "cocktail", "De zonnige nicht van de Aperol Spritz. Iets zoeter, even gevaarlijk.",
    ["zoet", "fris", "fruitig", "sprankelend"], ["balloon", "#f0d24e", "red", ["ice", "lemon", "mint", "bubbles"]], ["build", 1, 2],
    [ml("cava", 90), ml("limoncello", 60), ml("sparkling-water", 30), ice, garnish("lemon", "Schijfje citroen"), garnish("mint", "Takje munt")],
    ["Vul het glas met ijs.", "Schenk de cava en limoncello erover.", "Werk af met het bruiswater en roer één keer.", "[lemon] Voeg een schijfje citroen toe.", "[mint] Klop een takje munt wakker in uw handpalm en steek het erbij."], { ...pr, ice: iceFull }),
  drink("aperol-tonic", "11", "Aperol Tonic", C, "cocktail", "Dubbel bitter, dubbel fris. Voor wie geen cava nodig heeft.",
    ["bitter", "fris", "sprankelend"], ["highball", "#ec7b3a", "gold", ["ice", "bubbles"]], ["build", 1, 2],
    [ml("aperol", 60), ml("tonic", 120), ice],
    ["Vul het glas met ijs.", "Schenk de Aperol over het ijs.", "Vul aan met de tonic en roer één keer."], { ice: iceFull }),
  drink("limoncello-tonic", "12", "Limoncello Tonic", C, "cocktail", "Zoete citroen ontmoet bittere tonic. Ze kunnen het goed vinden.",
    ["zoet", "bitter", "fris", "sprankelend"], ["highball", "#f2dc74", "olive", ["ice", "bubbles"]], ["build", 1, 2],
    [ml("limoncello", 50), ml("tonic", 120), ice],
    ["Vul het glas met ijs.", "Schenk de limoncello over het ijs.", "Vul aan met de tonic en roer één keer."], { ice: iceFull }),
  drink("amaretto-cola", "13", "Amaretto Cola", C, "cocktail", "Smaakt naar cola met een geheim.",
    ["zoet", "sprankelend"], ["highball", "#5a2a18", "red", ["ice", "bubbles"]], ["build", 1, 2],
    [ml("amaretto", 50), ml("cola-zero", 120), ice],
    ["Vul het glas met ijs.", "Schenk de Disaronno over het ijs.", "Vul aan met de cola en roer één keer."], { ice: iceFull }),
  drink("gin-agrum", "14", "Gin Agrum", C, "cocktail", "Een gin-tonic die liever citrus draagt.",
    ["fris", "fruitig", "sprankelend"], ["balloon", "#f0b45a", "olive", ["ice", "bubbles"]], ["build", 1, 2],
    [ml("gin", 50), ml("agrum", 150), ice],
    ["Vul het glas met ijs.", "Schenk de gin over het ijs.", "Giet de Schweppes Agrum er traag bij en roer één keer."], { ice: iceFull }),
  drink("aperol-sour", "15", "Aperol Sour", C, "cocktail", "Bitter vanonder, zacht vanboven.",
    ["bitter", "zuur"], ["rocks", "#e96f38", "olive", ["foam", "ice"]], ["shake", 2, 5],
    [ml("aperol", 60), lemon(30), syrup(15), foam, ice],
    ["Doe de Aperol, {lemon}, {sugar-syrup} en schuimdruppels in de shaker. Doseer de druppels volgens de verpakking.", "Shake eerst 10 seconden zonder ijs voor het schuim.", "Voeg ijs toe en shake nog eens 12 seconden.", "Zeef in een glas met vers ijs."], { ice: iceShake }),
  drink("limoncello-sour", "16", "Limoncello Sour", C, "cocktail", "Citroen in tweevoud, onder een wolkje.",
    ["zoet", "zuur", "fruitig"], ["rocks", "#f1d65c", "red", ["foam", "ice"]], ["shake", 2, 5],
    [ml("limoncello", 60), lemon(25), foam, ice],
    ["Doe de limoncello, {lemon} en schuimdruppels in de shaker. Doseer de druppels volgens de verpakking.", "Shake eerst 10 seconden zonder ijs voor het schuim.", "Voeg ijs toe en shake nog eens 12 seconden.", "Zeef in een glas met vers ijs."], { ice: iceShake }),
  drink("rum-sour", "17", "Rum Sour", C, "cocktail", "De daiquiri, maar dan met een donsdeken.",
    ["zuur", "fris"], ["rocks", "#ecdf9f", "gold", ["foam", "ice"]], ["shake", 2, 5],
    [ml("white-rum", 60), lemon(30), syrup(15), foam, ice],
    ["Doe de rum, {lemon}, {sugar-syrup} en schuimdruppels in de shaker. Doseer de druppels volgens de verpakking.", "Shake eerst 10 seconden zonder ijs voor het schuim.", "Voeg ijs toe en shake nog eens 12 seconden.", "Zeef in een glas met vers ijs."], { ice: iceShake }),
  drink("italian-sunset", "18", "Italian Sunset", C, "cocktail", "Aperol en limoncello delen een strandstoel.",
    ["zoet", "bitter", "fris", "sprankelend"], ["highball", "#f09a3a", "red", ["ice", "bubbles"]], ["build", 1, 2],
    [ml("aperol", 40), ml("limoncello", 30), ml("sparkling-water", 100), ice],
    ["Vul het glas met ijs.", "Schenk de limoncello en Aperol over het ijs.", "Vul aan met het bruiswater en roer één keer."], { ice: iceFull }),
  drink("caribbean-agrum", "19", "Caribbean Agrum", C, "cocktail", "Rum met citrus. De palmboom moet u er zelf bij denken.",
    ["fris", "fruitig", "zuur", "sprankelend"], ["highball", "#f1b95c", "olive", ["ice", "bubbles", "lime"]], ["build", 1, 2],
    [ml("white-rum", 50), ml("agrum", 120), lime(15), ice],
    ["Vul het glas met ijs.", "Schenk de rum en {lime} over het ijs.", "Vul aan met de Schweppes Agrum en roer één keer."], { ice: iceFull }),
  drink("french-75", "20", "French 75", C, "cocktail", "Gin in gala. Uitermate geschikt om mee af te tellen.",
    ["fris", "zuur", "sprankelend"], ["flute", "#efdf9b", "gold", ["bubbles", "lemon"]], ["shake", 2, 4],
    [ml("gin", 30), lemon(15), syrup(10), ml("cava", 60), ice],
    ["Doe de gin, {lemon} en {sugar-syrup} in de shaker.", "Vul met ijs en shake 12 seconden.", "Zeef in een flûte.", "Vul traag aan met de cava. Nooit mee shaken."], { ice: iceShakeOnly }),

  drink("virgin-mojito", "M1", "Virgin Mojito", M, "mocktail", "Alles van de Mojito, behalve de discussie achteraf.",
    ["fris", "zuur", "kruidig", "sprankelend"], ["highball", "#dbe5b8", "olive", ["ice", "mint", "lime", "bubbles"]], ["muddle", 2, 4],
    [lime(25), syrup(15), mint(8), ml("sparkling-water", 120), ice],
    ["Doe de munt, {lime} en {sugar-syrup} in het glas.", "Druk de munt zacht aan. Kneuzen, niet vermalen.", "Vul het glas met ijs.", "Schenk het bruiswater erbovenop en roer één keer."], { ...pr, ice: iceFull }),
  drink("virgin-lime-fizz", "M2", "Virgin Lime Fizz", M, "mocktail", "Limoen met bubbels. Klein gebaar, groot effect.",
    ["fris", "zuur", "sprankelend"], ["highball", "#d5de96", "gold", ["ice", "lime", "bubbles"]], ["build", 1, 2],
    [lime(25), syrup(20), ml("sparkling-water", 150), ice],
    ["Roer {lime} en {sugar-syrup} door elkaar in het glas.", "Vul het glas met ijs.", "Schenk het bruiswater erbovenop en roer één keer."], { ice: iceFull }),
  drink("citrus-cooler", "M3", "Citrus Cooler", M, "mocktail", "Drie soorten citrus, één richting: verfrissend.",
    ["fris", "fruitig", "sprankelend"], ["balloon", "#f0bf62", "red", ["ice", "lime", "bubbles"]], ["build", 1, 2],
    [ml("agrum", 100), ml("sprite-zero", 80), lime(15), ice],
    ["Vul het glas met ijs.", "Schenk {lime} over het ijs.", "Vul aan met de Schweppes Agrum en Sprite Zero. Roer één keer."], { ...pr, ice: iceFull }),
  drink("ginger-lemonade", "M4", "Ginger Lemonade", M, "mocktail", "Limonade met een pittig karakter.",
    ["fris", "zuur", "kruidig", "sprankelend"], ["highball", "#efdc88", "olive", ["ice", "lemon", "ginger", "bubbles"]], ["muddle", 2, 4],
    [lemon(25), syrup(20), line("ginger", 3, "dunne schijfjes", { label: "Verse gember" }), ml("sparkling-water", 150), ice],
    ["Doe de gember, {lemon} en {sugar-syrup} in het glas.", "Druk de gember stevig aan.", "Vul het glas met ijs.", "Schenk het bruiswater erbovenop en roer één keer."], { ...pr, ice: iceFull }),
  drink("lemon-sour", "M5", "Lemon Sour", M, "mocktail", "Een volwaardige sour zonder bijsluiter.",
    ["zuur", "fris", "sprankelend"], ["rocks", "#f1e08a", "gold", ["ice", "lemon"]], ["shake", 2, 4],
    [lemon(30), syrup(20), { ...foam, required: false, needs_alcohol_free: true }, ml("sparkling-water", 100), ice],
    ["Doe {lemon} en {sugar-syrup} in de shaker.", "[foam-drops] Voeg de schuimdruppels toe volgens de verpakking.", "Vul met ijs en shake 12 seconden.", "Zeef in een glas met vers ijs.", "Schenk het bruiswater erbovenop. Nooit mee shaken."], { ice: iceShake }),
  drink("bitter-lemon", "M6", "Bitter Lemon", M, "mocktail", "Voor volwassenen die geen zoet drankje willen.",
    ["bitter", "zuur", "sprankelend"], ["highball", "#ece6b0", "red", ["ice", "lemon", "bubbles"]], ["build", 1, 2],
    [ml("tonic", 150), lemon(20), syrup(10), ice],
    ["Roer {lemon} en {sugar-syrup} door elkaar in het glas.", "Vul het glas met ijs.", "Schenk de tonic er traag bij en roer één keer."], { ice: iceFull }),
  drink("midnight-lime", "M7", "Midnight Lime", HS, "mocktail",
    "Onze signature zonder alcohol. Citrus, limoen en munt, en helder tot lang na middernacht.",
    ["fris", "fruitig", "kruidig", "sprankelend"], ["balloon", "#cdd87a", "olive", ["ice", "lime", "mint", "bubbles"]], ["muddle", 2, 3],
    [ml("agrum", 100), ml("sparkling-water", 60), lime(20), syrup(10), mint(4), ice],
    ["Doe de munt, {lime} en {sugar-syrup} in het glas.", "Druk de munt zacht aan.", "Vul het glas met ijs.", "Schenk de Schweppes Agrum en het bruiswater erbij. Roer één keer."],
    { ...star, sort: 15, ice: iceFull }),
];

// Dranken zonder recept.
const serve = (id, name, category, description, look, lines, steps, flavours = [], extra = {}) =>
  recipes.push(drink(id, "", name, category, "drink", description, flavours, look, ["serve", 1, 1], lines, steps, extra));
const alc = { alcoholic: true };
const bottle = (id) => [line(id, 1, "stuk")];
const beerSteps = ["Spoel het glas met koud water.", "Schenk in één vloeiende beweging uit en rond af met een schuimkraag."];
serve("bier-stella", "Stella Artois", "bier", "Pils. 33 cl. Leuven, zoals het hoort.", ["beer", "#eebb3f", "red", ["head", "bubbles"]], bottle("stella"), beerSteps, ["fris", "bitter"], alc);
serve("bier-magma", "Troubadour Magma", "bier", "Hoppige tripel met een stevige beet. 33 cl.", ["tulip", "#d58a2c", "gold", ["head"]], bottle("magma"), beerSteps, ["bitter", "fruitig"], alc);
serve("bier-orval", "Orval", "bier", "Trappist met een eigen willetje. 33 cl.", ["chalice", "#cf7f2a", "olive", ["head"]], bottle("orval"), ["Neem een kelkglas.", "Schenk rustig uit. Laat het laatste bodempje met gist in de fles, of niet."], ["bitter", "kruidig"], alc);
serve("bier-hivernale", "Rochehaut Hivern'Ale", "bier", "Winterbier uit de Ardennen. 33 cl, en met mate voorradig.", ["tulip", "#9a4a22", "red", ["head"]], bottle("hivernale"), beerSteps, ["kruidig"], alc);
serve("bier-alcoholvrij", "Alcoholvrij bier", "bier", "Het volledige ritueel, zonder de alcohol.", ["beer", "#ecc35a", "olive", ["head", "bubbles"]], [line("beer-alcohol-free", 1, "stuk")], beerSteps, ["fris", "bitter"]);
const glass = (id, q = 125) => [ml(id, q)];
serve("wijn-cava", "Cava", "wijn-bubbels", "Bubbels voor middernacht, en voor alle uren ervoor.", ["flute", "#f0dd90", "gold", ["bubbles"]], glass("cava", 100), ["Hou de flûte schuin en schenk traag in."], ["fris", "sprankelend"], alc);
serve("wijn-anjou", "Château de Brossay Cabernet d'Anjou", "wijn-bubbels", "Rosé uit de Loire, met een zoete toets.", ["wine", "#ea8f82", "olive"], glass("rose-anjou"), ["Serveer goed gekoeld."], ["zoet", "fruitig"], alc);
serve("wijn-granbeau", "Granbeau Grande Cuvée Rosé", "wijn-bubbels", "Rosé voor wie de zomer mist.", ["wine", "#f0aa98", "red"], glass("rose-granbeau"), ["Serveer goed gekoeld."], ["fris", "fruitig"], alc);
serve("wijn-roubine", "Les Hauts Rocs La Roubine Rouge", "wijn-bubbels", "Rood, en ruim voorradig.", ["wine", "#7d1f26", "gold"], glass("red-roubine"), ["Schenk het glas tot een derde vol."], ["fruitig", "kruidig"], alc);
serve("wijn-wit", "Witte wijn", "wijn-bubbels", "Koel, helder en discreet.", ["wine", "#eee09a", "olive"], glass("white-wine"), ["Serveer goed gekoeld."], ["fris"], alc);
const soft = (id, ingId, name, desc, colour, tone, fl, art = ["ice", "bubbles"], q = 330) =>
  serve(id, name, "frisdranken", desc, ["highball", colour, tone, art], [ml(ingId, q), { ...ice, required: false }], ["Schenk uit in een glas, met ijs als u dat graag hebt."], fl);
soft("fris-cola", "cola-zero", "Coca-Cola Zero", "Nul suiker, volle overtuiging.", "#4a2114", "red", ["zoet", "sprankelend"]);
soft("fris-sprite", "sprite-zero", "Sprite Zero", "Helder van geest en van uitzicht.", "#e6ecdc", "olive", ["fris", "zoet", "sprankelend"]);
soft("fris-agrum", "agrum", "Schweppes Agrum", "Citrus met pretlichtjes.", "#f1b552", "gold", ["fris", "fruitig", "sprankelend"]);
soft("fris-tonic", "tonic", "Tonic", "Ook zonder gin een persoonlijkheid.", "#e8ecdf", "olive", ["bitter", "fris", "sprankelend"], ["ice", "bubbles"], 250);
soft("fris-bruiswater", "sparkling-water", "Bruiswater", "Water met ambitie.", "#dfe9e6", "gold", ["fris", "sprankelend"], ["ice", "bubbles"], 250);
soft("fris-plat-water", "still-water", "Plat water", "Tussen twee cocktails het slimste idee van de avond.", "#dbe7e6", "olive", ["fris"], [], 250);
soft("fris-sinaasappelsap", "orange-juice", "Sinaasappelsap", "Technisch gezien ontbijt.", "#f2a32f", "red", ["zoet", "fruitig"], [], 200);
soft("fris-ananassap", "pineapple-juice", "Ananassap", "Tropisch, ook in de kelder.", "#f3cf4b", "olive", ["zoet", "fruitig"], [], 200);
const milk = { ...ml("milk", 30, { required: false }), label: "Volle melk" };
serve("warm-koffie", "Koffie", "koffie-thee", "De officiële sponsor van 02.00 uur.", ["mug", "#3b2015", "gold", ["steam"]], [line("coffee", 1, "kopje"), milk], ["Zet een verse kop.", "[milk] Voeg melk toe naar smaak."], ["bitter"]);
serve("warm-deca", "Cafeïnevrije koffie", "koffie-thee", "Alle gezelligheid, geen klaarwakkere nacht.", ["mug", "#53301f", "olive", ["steam"]], [line("decaf", 1, "kopje"), milk], ["Zet een verse kop.", "[milk] Voeg melk toe naar smaak."], ["bitter"]);
serve("warm-thee", "Thee", "koffie-thee", "Voor diplomaten en vroege vogels.", ["mug", "#b9682a", "red", ["steam"]], [line("tea", 1, "zakje")], ["Overgiet met heet water en laat 3 tot 5 minuten trekken."], ["kruidig"]);

export const settings = {
  idle_seconds: 90, rotate_seconds: 14, stock_tracking: false, show_qr: true,
};
export const defaults = () => structuredClone({ revision: 0, categories, ingredients, recipes, settings });
