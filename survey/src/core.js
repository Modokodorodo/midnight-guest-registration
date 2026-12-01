export function visible(questions, answers) {
  return questions.filter(
    (q) => !q.when || q.when.values.includes(answers[q.when.id]),
  );
}
export function display(q, answers) {
  const value = answers[q.id];
  if (value == null || value === "" || (Array.isArray(value) && !value.length))
    return "Niet ingevuld";
  const base =
    q.type === "range"
      ? value + " / 5 · " + q.options[value]
      : [].concat(value).join(", ");
  return answers[q.id + "_extra"]
    ? base + " (" + answers[q.id + "_extra"] + ")"
    : base;
}
export function profile(config, answers) {
  let best = config.profiles.find((p) => p.title === config.fallback),
    highest = 0;
  for (const candidate of config.profiles) {
    const score = candidate.rules.reduce(
      (sum, r) =>
        sum +
        ([].concat(answers[r.question] ?? []).includes(r.value) ? r.points : 0),
      0,
    );
    if (score > highest) {
      highest = score;
      best = candidate;
    }
  }
  return best;
}
export function element(tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
export function button(text, fn, cls = "secondary") {
  const b = element("button", text, cls);
  b.type = "button";
  b.onclick = fn;
  return b;
}
export async function jsonFile(url) {
  const r = await fetch(url);
  if (!r.ok) throw Error("Bestand niet beschikbaar");
  return r.json();
}
