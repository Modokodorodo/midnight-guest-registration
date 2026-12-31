// Originele SVG-illustraties: inktlijn, vlakke kleur en rasterpunten, zoals het bord in de uitnodiging.
import { h } from "./dom.js";
const INK = "#191919", PAPER = "#fffdf6";
// bowl: binnenvorm van het glas · top: vloeistofniveau · rim: [x1, x2, y] · y0/y1: ijszone
const G = {
  highball: { bowl: "M62 42 L69 206 Q70 212 76 212 H124 Q130 212 131 206 L138 42Z", top: 66, rim: [62, 138, 42], ice: [[80, 78, -12], [106, 84, 14], [84, 112, 9], [108, 122, -8], [88, 150, -14]], base: "M71 200 H129" },
  rocks: { bowl: "M46 98 L53 204 Q54 212 62 212 H138 Q146 212 147 204 L154 98Z", top: 122, rim: [46, 154, 98], ice: [[68, 132, -10], [104, 128, 12], [84, 164, 6], [116, 166, -12]], base: "M55 200 H145" },
  coupe: { bowl: "M34 74 Q40 132 100 134 Q160 132 166 74Z", top: 88, rim: [34, 166, 74], ice: [], stem: [134, 212] },
  balloon: { bowl: "M54 44 C34 104 52 152 100 154 C148 152 166 104 146 44Z", top: 72, rim: [54, 146, 44], ice: [[66, 82, -14], [100, 78, 10], [74, 114, 8], [106, 112, -10]], stem: [154, 212] },
  wine: { bowl: "M62 40 C44 100 58 148 100 150 C142 148 156 100 138 40Z", top: 98, rim: [62, 138, 40], ice: [], stem: [150, 212] },
  flute: { bowl: "M80 26 C74 92 80 148 100 152 C120 148 126 92 120 26Z", top: 50, rim: [80, 120, 26], ice: [], stem: [152, 212] },
  beer: { bowl: "M56 36 L70 204 Q71 212 78 212 H122 Q129 212 130 204 L144 36Z", top: 50, rim: [56, 144, 36], ice: [], base: "M72 199 H128" },
  tulip: { bowl: "M58 42 C66 62 46 84 48 112 C50 146 76 158 100 158 C124 158 150 146 152 112 C154 84 134 62 142 42Z", top: 60, rim: [58, 142, 42], ice: [], stem: [158, 212] },
  chalice: { bowl: "M36 66 L46 112 Q56 146 100 148 Q144 146 154 112 L164 66Z", top: 80, rim: [36, 164, 66], ice: [], stem: [148, 212], thick: true },
  mug: { bowl: "M50 100 V196 Q50 212 66 212 H122 Q138 212 138 196 V100Z", top: 114, rim: [50, 138, 100], ice: [], handle: true },
};
export const GLASSES = {
  highball: "Longdrinkglas", rocks: "Tumbler", coupe: "Coupeglas", balloon: "Groot wijnglas", wine: "Wijnglas", flute: "Flûte",
  beer: "Bierglas", tulip: "Tulpglas", chalice: "Kelkglas", mug: "Kop",
};
let uid = 0;
const wheel = (x, y, r, rind, flesh, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot})"><circle r="${r}" fill="${rind}" stroke="${INK}" stroke-width="3"/><circle r="${r - 5}" fill="${PAPER}"/>${
  Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45})" d="M0 -3 L${(r - 8) * 0.34} ${-(r - 8) * 0.88} Q0 ${-(r - 6)} ${-(r - 8) * 0.34} ${-(r - 8) * 0.88}Z" fill="${flesh}"/>`).join("")}</g>`;
const leaf = (x, y, rot, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M0 0 C-15 -10 -14 -32 0 -44 C14 -32 15 -10 0 0Z" fill="#69734b" stroke="${INK}" stroke-width="2.6"/><path d="M0 -2 V-36 M0 -12 L-7 -19 M0 -12 L7 -19 M0 -22 L-6 -29 M0 -22 L6 -29" stroke="${INK}" stroke-width="1.6" fill="none"/></g>`;

export function artSvg({ glass, colour, art = [] }, { title = "" } = {}) {
  const g = G[glass] || G.highball, id = "a" + ++uid, has = (x) => art.includes(x);
  const col = /^#[0-9a-f]{6}$/i.test(colour) ? colour : "#e5b94f";
  const [x1, x2, ry] = g.rim, back = [], front = [];
  if (has("mint")) back.push(leaf(x1 + 24, ry + 8, -24), leaf(x1 + 36, ry + 6, 8, 1.1), leaf(x1 + 46, ry + 10, 38, 0.9));
  if (has("steam")) back.push(`<path d="M78 84 q-10 -12 0 -24 t0 -24 M104 84 q-10 -12 0 -24 t0 -24" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>`);
  const cx = x2 - 4, cy = ry + 2;
  if (has("lemon")) front.push(wheel(cx, cy, 25, "#e5b94f", "#f3d676", 12));
  else if (has("lime")) front.push(wheel(cx, cy, 24, "#69734b", "#b9c77a", 12));
  else if (has("orange")) front.push(wheel(cx, cy, 27, "#e07a2c", "#f2a65a", 12));
  if (has("ginger")) front.push(`<path d="M${x1 - 12} ${ry + 4} q4 -20 22 -16 q18 4 12 20 q-8 14 -22 10 q-14 -2 -12 -14Z" fill="#d8b47a" stroke="${INK}" stroke-width="2.8"/><path d="M${x1 - 3} ${ry + 4} q10 -8 20 -2" stroke="${INK}" stroke-width="1.6" fill="none"/>`);
  if (has("cherry")) front.push(`<path d="M104 ${g.top - 12} Q108 ${ry - 24} 130 ${ry - 34}" stroke="${INK}" stroke-width="3" fill="none"/><circle cx="102" cy="${g.top - 6}" r="12" fill="#d74432" stroke="${INK}" stroke-width="3"/><path d="M96 ${g.top - 10} q3 -4 7 -3" stroke="${PAPER}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`);
  const ice = has("ice") ? g.ice.map(([x, y, r]) => `<rect x="${x}" y="${y}" width="27" height="27" rx="4" transform="rotate(${r} ${x + 13} ${y + 13})" fill="${PAPER}" fill-opacity=".62" stroke="${INK}" stroke-width="2.2"/>`).join("") : "";
  const bub = has("bubbles") ? [[92, 100], [108, 92], [96, 128], [112, 116], [101, 142], [90, 116], [106, 76]].filter(([, y]) => y > g.top + 6).map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 2 ? 2.6 : 3.8}" fill="none" stroke="${INK}" stroke-width="1.7"/>`).join("") : "";
  const foamH = has("foam") ? 15 : has("head") ? 20 : 0;
  const foam = foamH ? `<rect x="0" y="${g.top - foamH + 4}" width="200" height="${foamH}" fill="${PAPER}"/><path d="M0 ${g.top + 4} q8 6 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0" fill="${PAPER}" stroke="${INK}" stroke-width="2.2"/>` : `<path d="M0 ${g.top} H200" stroke="${INK}" stroke-width="2.4"/>`;
  const stem = g.stem ? (g.thick
    ? `<path d="M92 ${g.stem[0]} L94 178 L88 ${g.stem[1] - 4} H112 L106 178 L108 ${g.stem[0]}Z" fill="${PAPER}" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>`
    : `<path d="M96 ${g.stem[0]} V${g.stem[1] - 6} M104 ${g.stem[0]} V${g.stem[1] - 6}" stroke="${INK}" stroke-width="3.4"/>`)
    + `<path d="M62 ${g.stem[1]} Q100 ${g.stem[1] - 16} 138 ${g.stem[1]} Q100 ${g.stem[1] + 5} 62 ${g.stem[1]}Z" fill="${PAPER}" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>` : "";
  const handle = g.handle ? `<path d="M136 122 H152 Q172 122 172 148 Q172 176 136 178" fill="none" stroke="${INK}" stroke-width="13"/><path d="M136 122 H152 Q172 122 172 148 Q172 176 136 178" fill="none" stroke="${PAPER}" stroke-width="6"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="26 2 164 222" ${title ? `role="img" aria-label="${title.replace(/[<>&"]/g, "")}"` : 'aria-hidden="true"'}><defs><clipPath id="${id}"><path d="${g.bowl}"/></clipPath><pattern id="${id}p" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><circle cx="2" cy="2" r="1.25" fill="${INK}"/></pattern></defs>`
    + `<ellipse cx="116" cy="214" rx="66" ry="8" fill="url(#${id}p)"/>${back.join("")}${handle}${stem}<path d="${g.bowl}" fill="${PAPER}" fill-opacity=".82"/>`
    + `<g clip-path="url(#${id})"><rect x="0" y="${g.top}" width="200" height="170" fill="${col}"/>${ice}${bub}${foam}<rect x="${(x1 + x2) / 2 + (x2 - x1) * 0.2}" y="${ry}" width="100" height="190" fill="url(#${id}p)" opacity=".5"/>${g.base ? `<path d="${g.base}" stroke="${INK}" stroke-width="2.2"/>` : ""}</g>`
    + `<path d="${g.bowl}" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>${front.join("")}</svg>`;
}
// De invoer hierboven is beperkt tot vaste vormen en een gecontroleerde kleur.
export function drinkArt(r, cls = "art") {
  const box = h("div." + cls, { class: "tone-" + (["red", "olive", "gold"].includes(r.tone) ? r.tone : "gold") });
  // Een garnituur die op is, verdwijnt ook uit de tekening.
  const gone = new Set((r.lines || []).filter((l) => !l.ok).map((l) => l.ingredient_id));
  box.innerHTML = artSvg({ ...r, art: r.art.filter((a) => !gone.has(a)) });
  return box;
}
// Fles met glas en citrus voor de kop van de kaart.
export function heroSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="20 0 444 392" aria-hidden="true"><defs><pattern id="hp" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><circle cx="2" cy="2" r="1.6" fill="${INK}"/></pattern></defs>
<ellipse cx="236" cy="372" rx="176" ry="16" fill="url(#hp)"/>
<path d="M84 30 H122 V112 Q122 130 138 146 Q152 160 152 186 V352 Q152 368 136 368 H70 Q54 368 54 352 V186 Q54 160 68 146 Q84 130 84 112Z" fill="#69734b" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
<path d="M120 128 Q150 156 150 190 V350 Q148 366 128 366 V190 Q128 160 116 140Z" fill="url(#hp)"/>
<rect x="80" y="14" width="46" height="24" fill="#d74432" stroke="${INK}" stroke-width="6"/><path d="M84 66 H122" stroke="${INK}" stroke-width="4"/>
<rect x="54" y="204" width="98" height="104" fill="${PAPER}" stroke="${INK}" stroke-width="5"/><path d="M66 220 H140 M66 292 H140" stroke="${INK}" stroke-width="2.5"/>
<text x="103" y="272" text-anchor="middle" font-family="Helvetica Neue,Arial,sans-serif" font-weight="800" font-size="46" letter-spacing="-3" fill="#d74432">26</text>
<g transform="translate(150 34) scale(1.56)">${artSvg({ glass: "coupe", colour: "#e2602f", art: ["lemon"] }).replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "")}</g>
<g transform="translate(176 336)">${wheel(0, 0, 32, "#69734b", "#b9c77a", 20)}</g></svg>`;
}
