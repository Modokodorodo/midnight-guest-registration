// h("div.klas", { onclick, "aria-label": … }, kinderen…). Tekst wordt nooit als HTML gelezen.
export function h(spec, props, ...kids) {
  const [tag, ...cls] = spec.split(".");
  const node = document.createElement(tag || "div");
  if (cls.length) node.className = cls.join(" ");
  if (props != null && Object.getPrototypeOf(props) !== Object.prototype) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k === "value" || k === "checked") node[k] = v;
    else if (k === "class") node.className += " " + v;
    else node.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(3)) if (kid != null && kid !== false) node.append(kid);
  return node;
}
// Als replaceChildren, maar met lijsten en zonder lege waarden.
export const put = (node, ...kids) => node.replaceChildren(...kids.flat(3).filter((k) => k != null && k !== false));
export const $ = (s, root = document) => root.querySelector(s);
const nf = new Intl.NumberFormat("nl-BE", { maximumFractionDigits: 2 });
export const num = (n) => nf.format(n);
export const amount = (l) => (l.quantity == null ? l.unit || "" : num(l.quantity) + " " + plural(l.unit, l.quantity));
const plural = (u, n) => (n === 1 ? u : { stuk: "stuks", kopje: "kopjes", zakje: "zakjes" }[u] || u) || "";
// Werkt ook op een lokaal http-adres, waar randomUUID ontbreekt.
export const uuid = () => crypto.randomUUID?.() || "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
