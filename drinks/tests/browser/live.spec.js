import { test, expect } from "@playwright/test";
const GIN = ["Midnight Sunset", "Gin-tonic", "Gin Fizz", "Gimlet", "Gin Agrum", "French 75"];
const reset = (request, data = {}) => request.post("http://127.0.0.1:4174/test/reset", { data });
const drink = (page, name) => page.locator("#menu h3", { hasText: new RegExp("^" + name + "$") });
const row = (page, id) => page.locator(`.ing[data-id="${id}"]`);
const mark = (page, id, label) => row(page, id).getByRole("button", { name: label, exact: true }).click();
async function signIn(page, who = "organisator@bar.test") {
  await page.goto("drinks/admin/");
  await page.getByLabel("E-mailadres").fill(who);
  await page.getByLabel("Wachtwoord").fill("proefwachtwoord");
  await page.getByRole("button", { name: "Aanmelden" }).click();
}
test.beforeEach(({ request }) => reset(request));

test("Feestscenario: gin en munt op, live op het andere scherm", async ({ browser }) => {
  const desk = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await desk.goto("drinks/");
  await expect(desk.locator(".conn")).toBeHidden();
  await signIn(phone);
  await expect(phone.locator(".counts")).toContainText("20cocktails");
  const before = await desk.locator("#menu h3").allTextContents();
  await mark(phone, "gin", "Op");
  for (const n of GIN) await expect(drink(desk, n)).toHaveCount(0);
  expect((await desk.locator("#menu h3").allTextContents()).sort()).toEqual(before.filter((n) => !GIN.includes(n)).sort());
  await expect(phone.locator(".dock")).toContainText("Alles is opgeslagen.");
  await mark(phone, "gin", "Beschikbaar");
  await expect(desk.locator("#menu h3")).toHaveText(before);
  await mark(phone, "mint", "Op");
  await expect(drink(desk, "Mojito")).toHaveCount(0);
  await expect(drink(desk, "Virgin Mojito")).toHaveCount(0);
  await expect(drink(desk, "Limoncello Spritz")).toHaveCount(1);
  await phone.getByRole("button", { name: /Maak ongedaan/ }).click();
  await expect(drink(desk, "Mojito")).toHaveCount(1);
});
test("Zonder Realtime neemt polling over", async ({ browser, request }) => {
  await reset(request, { realtime: false });
  const desk = await (await browser.newContext()).newPage(), phone = await (await browser.newContext()).newPage();
  await desk.goto("drinks/"); await signIn(phone);
  await mark(phone, "cava", "Op");
  for (const n of ["Aperol Spritz", "Limoncello Spritz", "French 75"]) await expect(drink(desk, n)).toHaveCount(0, { timeout: 12000 });
  await expect(desk.locator('.row[data-id="wijn-cava"]')).toHaveCount(0);
  await expect(drink(desk, "Aperol Tonic")).toHaveCount(1);
});
test("Recept: hoeveelheden, sluiten en verdwijnen tijdens het lezen", async ({ page, browser }) => {
  await page.goto("drinks/");
  await drink(page, "Mojito").click();
  const sheet = page.locator("dialog.sheet");
  await expect(sheet.locator(".lines")).toContainText("50 ml");
  await sheet.getByRole("button", { name: "4", exact: true }).click();
  await expect(sheet.locator(".lines li").first()).toContainText("200 ml");
  await expect(sheet.locator(".lines li").last()).toContainText("royaal");
  await sheet.getByRole("button", { name: "Sluit recept" }).click();
  await expect(sheet).toBeHidden();
  await drink(page, "Daiquiri").click();
  const phone = await (await browser.newContext()).newPage(); await signIn(phone); await mark(phone, "white-rum", "Op");
  await expect(sheet).toBeHidden();
  await expect(page.locator(".toast")).toContainText("net op");
});
test("Mislukte wijziging: duidelijk gemeld en opnieuw te proberen", async ({ page, browser }) => {
  const desk = await (await browser.newContext()).newPage(); await desk.goto("drinks/");
  await signIn(page);
  await page.route("**/rest/v1/bar_ingredients*", (r) => r.abort());
  await mark(page, "aperol", "Op");
  await expect(page.locator(".dock")).toContainText("1 wijziging is niet opgeslagen.");
  await expect(row(page, "aperol")).toContainText("Niet opgeslagen");
  await expect(drink(desk, "Aperol Tonic")).toHaveCount(1);
  await page.unroute("**/rest/v1/bar_ingredients*");
  await page.getByRole("button", { name: "Opnieuw proberen" }).click();
  await expect(page.locator(".dock")).toContainText("Alles is opgeslagen.");
  await expect(drink(desk, "Aperol Tonic")).toHaveCount(0);
});
test("Offline scherm houdt de laatste kaart en herstelt zonder herladen", async ({ page, browser }) => {
  const phone = await (await browser.newContext()).newPage(); await signIn(phone); await mark(phone, "gin", "Op");
  await page.goto("drinks/"); await expect(drink(page, "Gimlet")).toHaveCount(0);
  await page.route("**/rest/v1/**", (r) => r.abort());
  await expect(page.locator(".conn")).toContainText("Geen verbinding", { timeout: 25000 });
  await page.reload();
  await expect(drink(page, "Mojito")).toHaveCount(1); await expect(drink(page, "Gimlet")).toHaveCount(0);
  await mark(phone, "gin", "Beschikbaar");
  await page.unroute("**/rest/v1/**");
  await expect(drink(page, "Gimlet")).toHaveCount(1, { timeout: 12000 });
  await expect(page.locator(".conn")).toBeHidden();
});
test("Alleen organisatoren komen binnen", async ({ page }) => {
  await signIn(page, "gast@bar.test");
  await expect(page.getByRole("alert")).toContainText("geen organisator");
  await expect(page.locator(".ing")).toHaveCount(0);
});
