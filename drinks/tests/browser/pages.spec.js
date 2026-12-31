import { test, expect } from "@playwright/test";
const sizes = [[390, 844], [430, 932], [768, 1024], [1920, 1080], [1080, 1920]];
test.beforeEach(({ request }) => request.post("http://127.0.0.1:4174/test/reset", { data: {} }));
const admin = async (page) => {
  await page.goto("drinks/admin/"); await page.getByLabel("E-mailadres").fill("organisator@bar.test"); await page.getByLabel("Wachtwoord").fill("proefwachtwoord");
  await page.getByRole("button", { name: "Aanmelden" }).click(); await expect(page.locator(".counts")).toContainText("cocktails");
};
test("Geen horizontale overloop, geen fouten, alles onder het basispad", async ({ page }) => {
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("response", (r) => r.status() >= 400 && problems.push(r.status() + " " + r.url()));
  await admin(page);
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    for (const url of ["drinks/", "drinks/#limoncello-spritz", "drinks/admin/", "drinks/print/"]) {
      await page.goto(url); await expect(page.locator("#app > *").nth(1)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${url} ${width}`).toBe(true);
    }
  }
  expect(problems).toEqual([]);
});
test("Schermweergave past zonder scrollen en keert terug na inactiviteit", async ({ page }) => {
  for (const [width, height] of [[1920, 1080], [1080, 1920], [1366, 768], [1536, 864], [1536, 706], [864, 1536], [864, 1380], [707, 1536]]) {
    await page.setViewportSize({ width, height }); await page.goto("drinks/?kiosk=1");
    const tabs = page.locator(".tabs button"); await expect(tabs.first()).toBeVisible(); await expect(page.locator(".conn")).toBeHidden();
    expect(await tabs.count(), `${width}×${height} aantal pagina's`).toBeLessThanOrEqual([1080, 1920, 864, 1536].includes(height) ? 9 : 12);
    for (let i = 0; i < (await tabs.count()); i++) {
      await tabs.nth(i).click();
      expect(await page.evaluate(() => {
        const s = document.querySelector(".stage"), b = s.getBoundingClientRect();
        return [...s.querySelectorAll(".card,.row,.card-body>*")].every((x) => { const r = x.getBoundingClientRect(); return r.bottom <= b.bottom + 1 && r.right <= b.right + 1; }) && [...s.querySelectorAll(".card-body")].every((x) => x.scrollWidth <= x.clientWidth) && [...s.querySelectorAll(".card")].every((x) => x.clientHeight - x.querySelector(".art").offsetHeight < 2) && document.documentElement.scrollHeight <= innerHeight
          && [...document.querySelectorAll("#app *:not(svg *)")].every((x) => { const r = x.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= -1; });
      }), `${width}×${height} pagina ${i}`).toBe(true);
    }
  }
  await page.clock.install(); await page.goto("drinks/?kiosk=1");
  await expect(page.locator(".stage h2")).toHaveText("House Specials");
  await page.clock.runFor(14500); await expect(page.locator(".stage h2")).toContainText("Cocktails");
  await page.locator(".card").first().click(); await expect(page.locator("dialog.sheet")).toBeVisible();
  await page.clock.runFor(80000); await expect(page.locator("dialog.sheet")).toBeVisible();
  await page.clock.runFor(11000); await expect(page.locator("dialog.sheet")).toBeHidden();
  await expect(page.locator(".stage h2")).toHaveText("House Specials");
});
test("Filters, lege categorieën en verborgen categorie", async ({ page, browser }) => {
  await page.goto("drinks/");
  await page.getByRole("button", { name: "Mocktails", exact: true }).click();
  await expect(page.locator("#menu .card")).toHaveCount(7);
  await page.getByRole("button", { name: "Kruidig", exact: true }).click();
  await expect(page.locator("#menu .card")).toHaveCount(3);
  await page.getByRole("button", { name: "Alles", exact: true }).click();
  await page.getByRole("button", { name: "Kruidig", exact: true }).click();
  const org = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(); await admin(org);
  await org.locator('.ing[data-id="coffee"]').getByRole("button", { name: "Op", exact: true }).click();
  await expect(page.locator('[data-category="koffie-thee"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Koffie & Thee" })).toHaveCount(0);
  await org.getByRole("button", { name: "Drankjes", exact: true }).click();
  await org.getByRole("button", { name: "Categorie verbergen" }).nth(3).click();
  await expect(page.locator('[data-category="bier"]')).toHaveCount(0);
});
test("Beheer: uitzetten, voorraad, Pulco, nieuw ingrediënt en nieuw drankje", async ({ page, browser }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await admin(page);
  const guest = await (await browser.newContext()).newPage(); await guest.goto("drinks/");
  const card = (id) => guest.locator(`#menu [data-id="${id}"]`), saved = () => expect(page.locator(".dock")).toContainText("Alles is opgeslagen.");
  const tab = (n) => page.getByRole("button", { name: n, exact: true }).click();
  await tab("Drankjes"); await page.locator('.rec[data-id="daiquiri"] .switch').click(); await expect(card("daiquiri")).toHaveCount(0);
  await tab("Instellingen"); await page.getByRole("switch", { name: "Hoeveelheden bijhouden" }).click(); await saved();
  await tab("Voorraad");
  const am = page.locator('.ing[data-id="amaretto"]'); await am.getByRole("button", { name: /drankjes/ }).click();
  await am.getByRole("spinbutton").fill("225"); await am.getByRole("button", { name: "Telling" }).click(); await expect(am).toContainText("225 ml over"); await saved();
  await page.locator("#main h2").first().click(); await tab("Drankjes");
  const sour = page.locator('.rec[data-id="amaretto-sour"]'); await expect(sour).toContainText("Nog 3 porties");
  await sour.getByRole("button", { name: "Cocktail gemaakt" }).click(); await expect(sour).toContainText("Nog 2 porties");
  await tab("Voorraad"); for (const id of ["lime", "lemon", "pulco-lime"]) await page.locator(`.ing[data-id="${id}"]`).getByRole("button", { name: "Op", exact: true }).click(); await expect(card("gimlet")).toHaveCount(0);
  await page.locator('.ing[data-id="pulco-lime"]').getByRole("button", { name: "Beschikbaar", exact: true }).click();
  await tab("Instellingen"); await page.getByLabel(/ml Pulco/).fill("8"); await page.getByLabel(/ml Pulco/).press("Tab"); await expect(card("gimlet")).toHaveCount(1);
  await card("gimlet").click(); await expect(guest.locator(".lines")).toContainText("20 ml"); await expect(guest.locator(".steps")).toContainText("Pulco limoen"); await guest.keyboard.press("Escape");
  await tab("Voorraad"); await page.getByRole("button", { name: "Ingrediënt toevoegen" }).click();
  await page.locator(".editor").getByLabel("Naam", { exact: true }).fill("Vlierbloesem"); await page.getByRole("button", { name: "Bewaren" }).click(); await saved();
  await tab("Drankjes"); await page.getByRole("button", { name: "Drankje toevoegen" }).click(); const ed = page.locator(".editor");
  await ed.getByLabel("Naam", { exact: true }).fill("Vlierdroom"); await ed.getByLabel("Ingrediënt", { exact: true }).selectOption({ label: "Vlierbloesem" }); await ed.getByLabel("Hoeveelheid", { exact: true }).fill("40");
  await ed.getByLabel(/^Bereiding/).fill("Schenk in."); await page.getByRole("button", { name: "Bewaren" }).click();
  await expect(card("vlierdroom")).toHaveCount(1); await saved();
  await page.locator('.rec[data-id="vlierdroom"]').getByRole("button", { name: "Bewerken" }).click(); await page.locator(".editor").getByLabel("Naam", { exact: true }).fill("Vlierwens"); await page.getByRole("button", { name: "Bewaren" }).click();
  await expect(card("vlierdroom")).toContainText("Vlierwens");
});
test("Gelijktijdig afboeken van twee toestellen telt elke cocktail", async ({ request }) => {
  const rpc = (name, data) => request.post("http://127.0.0.1:4174/rest/v1/rpc/" + name, { data, headers: { authorization: "Bearer organizer" } });
  const made = await Promise.all(Array.from({ length: 16 }, () => rpc("bar_made", { recipe: "gin-tonic", uses: [{ id: "gin", amount: 50 }], request_id: crypto.randomUUID() })));
  expect(made.filter((r) => r.ok()).length).toBe(14);
  expect((await (await rpc("bar_admin_state", {})).json()).ingredients.find((i) => i.id === "gin").quantity).toBe(0);
});
test("A3: juiste selectie, niets afgesneden, exact papierformaat", async ({ page }, info) => {
  await page.setViewportSize({ width: 1600, height: 1000 }); await page.goto("drinks/print/");
  for (const [knop, naam] of [["Compacte kaart", "compact"], ["Receptenblad", "recepten"]]) {
    await page.getByRole("button", { name: knop }).click(); await expect(page.locator(".p-item")).toHaveCount(12);
    expect(await page.evaluate(() => [...document.querySelectorAll(".a3")].every((a) => { const f = a.querySelector(".p-foot").getBoundingClientRect(), s = a.getBoundingClientRect(); return f.bottom <= s.bottom && [...a.querySelectorAll(".p-item, .p-item *")].every((x) => { const r = x.getBoundingClientRect(); return r.bottom <= f.top + 1 && r.right <= s.right; }); }))).toBe(true);
    const sheets = await page.locator(".a3").count(), pdf = await page.pdf({ path: info.outputPath(naam + ".pdf"), preferCSSPageSize: true, printBackground: true }), t = pdf.toString("latin1");
    expect((t.match(/\/Type\s*\/Page\b/g) || []).length).toBe(sheets);
    const [, w, h] = t.match(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/); expect(Math.abs(w - 841.9)).toBeLessThan(1.5); expect(Math.abs(h - 1190.6)).toBeLessThan(1.5);
  }
});
test("Beeld draaien vanuit het beheer: live, leesbaar en aanraakbaar", async ({ page, browser }) => {
  await page.setViewportSize({ width: 1536, height: 864 }); await page.goto("drinks/?kiosk=1");
  await expect(page.locator(".stage h2")).toHaveText("House Specials");
  const org = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(); await admin(org);
  await org.getByRole("button", { name: "Instellingen", exact: true }).click();
  for (const [knop, w, h] of [["Rechtsom", 864, 1536], ["Linksom", 864, 1536], ["Omgekeerd", 1536, 864]]) {
    await org.getByRole("button", { name: knop, exact: true }).click();
    const frame = page.frameLocator("iframe.turned"); await expect(frame.locator(".card").first()).toBeVisible();
    await expect.poll(() => page.locator("iframe.turned").boundingBox()).toEqual({ x: 0, y: 0, width: 1536, height: 864 });
    const inner = page.frames().find((f) => f.url().includes("ingebed"));
    await expect.poll(() => inner.evaluate(() => [innerWidth, innerHeight])).toEqual([w, h]);
    const at = await inner.evaluate(() => { const r = document.querySelector(".card h3").getBoundingClientRect(); return [r.x + 20, r.y + 20]; });
    const [x, y] = { Rechtsom: [1536 - at[1], at[0]], Linksom: [at[1], 864 - at[0]], Omgekeerd: [1536 - at[0], 864 - at[1]] }[knop];
    await page.mouse.click(x, y); await expect(frame.locator("dialog.sheet")).toBeVisible();
    await frame.getByRole("button", { name: "Sluit recept" }).click(); await expect(frame.locator("dialog.sheet")).toBeHidden();
  }
  await org.getByRole("button", { name: "Niet", exact: true }).click();
  await expect(page.locator("iframe.turned")).toHaveCount(0); await expect(page.locator(".stage h2")).toBeVisible();
});
test("Zuur kiezen: citroen, limoen of Pulco, ook per vier", async ({ page }) => {
  for (const [width, height] of [[390, 844], [707, 1536], [864, 1536], [1536, 864]]) {
    await page.setViewportSize({ width, height }); await page.goto("drinks/"); await page.locator('#menu [data-id="amaretto-sour"]').click();
    const sheet = page.locator("dialog.sheet"), lines = sheet.locator(".lines li"), pick = (n) => sheet.locator(".sour").getByRole("button", { name: n, exact: true }).click();
    await expect(lines.nth(0)).toContainText("75 ml"); await expect(lines.nth(1)).toContainText("50 mlVers citroensap± 1 citroen"); await expect(lines.nth(4)).toContainText("3 stuks");
    await pick("Limoen"); await expect(lines.nth(1)).toContainText("Vers limoensap± 2 limoenen");
    await pick("Pulco"); await expect(lines.nth(1)).toContainText("50 mlPulco limoenNiets te persen"); await expect(sheet.locator(".steps li").first()).toContainText("Pulco limoen");
    await expect(sheet.locator(".sour")).toContainText("1 limoen = ± 30 ml Pulco");
    await sheet.getByRole("button", { name: "4", exact: true }).click(); await expect(lines.nth(1)).toContainText("200 ml");
    expect(await sheet.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    await sheet.getByRole("button", { name: "Sluit recept" }).click();
    await page.locator('#menu [data-id="gimlet"]').click(); await expect(sheet.locator('.sour [aria-pressed="true"]')).toHaveText("Limoen");
  }
});
