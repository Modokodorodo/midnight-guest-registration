import { display, visible } from "./core.js";
export const categories = {
  6: "Wereldkeukens",
  10: "Smaakprofielen",
  11: "Eiwitbronnen",
  15: "Eetlust",
  16: "Trek om 01.00 uur",
  18: "Dranken",
  21: "Desserttypes",
};
export function counts(rows, id) {
  const tally = new Map();
  for (const { answers } of rows) {
    for (const value of [].concat(answers[id] ?? [])) {
      if (value) tally.set(value, (tally.get(value) || 0) + 1);
    }
  }
  return [...tally].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "nl"),
  );
}
export function heat(rows) {
  const levels = rows.map((r) => r.answers["14"]).filter(Number.isInteger);
  return levels.length
    ? (levels.reduce((a, b) => a + b) / levels.length).toFixed(1) + " / 5"
    : "Niet ingevuld";
}
export function summary(rows) {
  return [
    "# Culinaire samenvatting",
    rows.length + " registraties",
    "Gemiddelde pikanttolerantie " + heat(rows),
    ...Object.entries(categories).map(
      ([id, title]) =>
        "## " +
        title +
        "\n" +
        counts(rows, id)
          .map(([v, n]) => "- " + v + " (" + n + ")")
          .join("\n"),
    ),
  ].join("\n\n");
}
function csvCell(value) {
  let s = String(value ?? "");
  if (/^[\s]*[=+@-]|^[\t\r\n]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function csv(rows, qs) {
  const head = [
    "Tijdstip",
    "Uitdrukkelijke toestemming allergiegegevens",
    ...qs.map((q) => q.title),
  ];
  return (
    "\uFEFF" +
    [
      head,
      ...rows.map((r) => [
        r.created_at,
        r.allergy_consent ? "Ja" : "Nee",
        ...qs.map((q) => display(q, r.answers)),
      ]),
    ]
      .map((line) => line.map(csvCell).join(";"))
      .join("\r\n")
  );
}
const md = (s) =>
  String(s)
    .replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c])
    .replace(/([\\`*_{}\[\]()#!|])/g, "\\$1");
export function markdown(rows, qs) {
  return rows
    .map(
      (r) =>
        "## " +
        md(r.answers["1"]) +
        "\n\n" +
        r.created_at +
        "\n\nToestemming allergiegegevens: " +
        (r.allergy_consent ? "Ja" : "Nee") +
        "\n\n" +
        visible(qs, r.answers)
          .map((q) => "- **" + q.title + "** " + md(display(q, r.answers)))
          .join("\n"),
    )
    .join("\n\n");
}
