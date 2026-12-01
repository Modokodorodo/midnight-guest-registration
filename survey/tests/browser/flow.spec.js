import { test, expect } from "@playwright/test";
const fake = "https://fixture.invalid";
async function config(page) {
  await page.route("**/runtime.js", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: 'export const settings={url:"' + fake + '",key:"test"}',
    }),
  );
}
test("Uitnodiging past op scherm, start na trage lading", async ({ page }) => {
  await page.route("**/questions.json", async (r) => {
    await new Promise((done) => setTimeout(done, 400));
    await r.continue();
  });
  await page.goto("/");
  await expect(page.locator("#start")).toBeEnabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator("#start").click();
  await expect(page.getByRole("heading")).toHaveText("Wie bent u?");
});
test("Registreren, teruggaan, corrigeren, toestemming en opnieuw verzenden", async ({
  page,
}) => {
  await config(page);
  let sends = 0,
    payload;
  await page.route(fake + "/rest/v1/rpc/submit_registration", async (r) => {
    sends++;
    payload = r.request().postDataJSON();
    await r.fulfill({
      status: sends === 1 ? 503 : 200,
      contentType: "application/json",
      body: sends === 1 ? "{}" : "true",
    });
  });
  await page.goto("/");
  await page.locator("#start").click();
  const next = () =>
    page
      .getByRole("button", { name: /Volgende|Controleer antwoorden/ })
      .click();
  await next();
  await expect(page.getByRole("alert")).toContainText("Vul");
  await page.locator(".field").fill("Testgast");
  await next();
  await page.getByText("← Vorige").click();
  await expect(page.locator(".field")).toHaveValue("Testgast");
  await next();
  for (let i = 2; i <= 11; i++) await next();
  await page.getByLabel("Geen beperkingen").check();
  await page.getByLabel("Veganistisch").check();
  await expect(page.getByLabel("Geen beperkingen")).not.toBeChecked();
  await next();
  // Keyboard selection stays on the question until the guest advances.
  async function radio(text) {
    const box = page.getByRole("radio", { name: text, exact: true });
    await box.focus();
    await box.press("Space");
    await next();
  }
  await radio("Ik ben niet zeker");
  await page.getByLabel("Sesam").check();
  await next();
  await next();
  await expect(page.getByRole("alert")).toContainText("Vul");
  await page.locator("textarea").fill("Bespreek sesam met mij.");
  await next();
  await radio("Ja");
  for (let i = 14; i <= 26; i++) await next();
  await page
    .getByRole("button", { name: "Wijzig vraag 1", exact: true })
    .click();
  await page.locator(".field").fill("Fictieve gast");
  await page.getByText("Terug naar controle").click();
  await expect(page.getByLabel("Persoonlijke uitnodigingscode")).toHaveCount(0);
  await page.getByText("Verstuur mijn registratie").click();
  expect(sends).toBe(0);
  await page.getByRole("checkbox").check();
  await page.getByText("Verstuur mijn registratie").click();
  await expect(page.getByRole("alert")).toContainText("tijdelijk");
  await expect(page.getByText("REGISTRATION APPROVED")).toHaveCount(0);
  await page.getByText("Opnieuw versturen").click();
  await expect(
    page.getByRole("heading", { name: "REGISTRATION APPROVED" }),
  ).toBeVisible();
  expect(payload).not.toHaveProperty("invite");
  expect(payload.permitted).toBe(true);
  expect(payload.reply["1"]).toBe("Fictieve gast");
  const download = page.waitForEvent("download");
  await page.getByText("Bewaar mijn gastenkaart").click();
  expect((await download).suggestedFilename()).toMatch(/png$/);
});
test("Organisator krijgt de gegevens na toestemming van de backend", async ({
  page,
}) => {
  await config(page);
  let allowed = false,
    reads = 0;
  await page.route(fake + "/**", async (r) => {
    const path = new URL(r.request().url()).pathname;
    let result;
    if (path.startsWith("/auth/"))
      result = { access_token: "fixture", expires_in: 3600 };
    else if (path.endsWith("is_midnight_organizer")) result = allowed;
    else {
      reads++;
      result = [
        {
          id: "00000000-0000-4000-8000-000000000001",
          created_at: "2026-12-01T10:00:00Z",
          answers: {
            1: "Testgast",
            13: "Ik ben niet zeker",
            "13B": "Sesam",
            "13C": "Ja",
            23: "Fictieve artiest — Song",
          },
          allergy_consent: true,
        },
      ];
    }
    await r.fulfill({ json: result });
  });
  await page.goto("/admin/");
  async function enter() {
    await page.getByLabel("E-mailadres").fill("test@example.invalid");
    await page.getByLabel("Wachtwoord").fill("fixture");
    await page.getByText("Aanmelden →").click();
  }
  await enter();
  await expect(page.getByRole("alert")).toContainText("organisator");
  expect(reads).toBe(0);
  allowed = true;
  await enter();
  await expect(page.locator("#safety")).toContainText("Sesam");
  for (const name of [
    "Volledig CSV",
    "Volledig JSON",
    "Volledig Markdown",
    "Culinaire samenvatting",
    "Muzieklijst",
  ]) {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name, exact: true }).click();
    expect((await download).suggestedFilename()).toBeTruthy();
  }
  await page.getByText("Afmelden").click();
  await expect(page.getByText("Sesam")).toHaveCount(0);
});
