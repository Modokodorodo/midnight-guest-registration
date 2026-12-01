import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { profile, visible } from "../src/core.js";
import { summary, csv, markdown } from "../src/analysis.js";
const config = (n) =>
  JSON.parse(fs.readFileSync("survey/src/config/" + n + ".json"));
test("Alle afdelingen en voorwaardelijke vragen", () => {
  const qs = config("questions");
  assert.equal(qs.length, 29);
  assert.equal(visible(qs, { 13: "Nee" }).length, 26);
  assert.equal(visible(qs, { 13: "Ik ben niet zeker" }).length, 29);
});
test("Profiel is deterministisch en gebruikt alleen culinaire antwoorden", () => {
  const profiles = config("profiles");
  for (const p of profiles.profiles)
    for (const r of p.rules)
      assert.ok(["5", "10", "14", "15", "16", "17"].includes(r.question));
  assert.equal(profile(profiles, { 14: 5 }).title, "The Human Incinerator");
  assert.equal(profile(profiles, {}).title, profiles.fallback);
});
test("Samenvatting bevat geen vrije tekst, exports behouden originele antwoorden", () => {
  const a = {
    1: "Fictieve gast",
    3: "Voorbeeldstraat",
    8: "Privé-opmerking",
    13: "Ja",
    "13B": "Vrije tekst",
    23: "=FORMULA()",
    18: ["Thee"],
  };
  const rows = [
    { answers: a, created_at: "2026-12-01", allergy_consent: true },
  ];
  assert.doesNotMatch(
    summary(rows),
    /Fictieve|Voorbeeld|Privé|Vrije tekst|FORMULA/,
  );
  assert.match(summary(rows), /Thee/);
  assert.match(csv(rows, config("questions")), /"'=FORMULA\(\)"/);
  assert.match(markdown(rows, config("questions")), /Privé-opmerking/);
});
