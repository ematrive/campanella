import { expect, openSample, T, test } from "./fixtures";

test("UC-005 Fermare una generazione lunga", async ({ page, app }) => {
  await openSample(page, app);
  await page.getByRole("button", { name: T("Bozze") }).click();
  await test.step("1. Si avvia una generazione lunga (3 bozze da 1 minuto)", async () => {
    await page.getByLabel(T("Quante bozze")).selectOption("3");
    await page.getByLabel(T("Tempo per bozza")).selectOption("60");
    await page.getByRole("button", { name: T("Genera bozze") }).click();
    await expect(page.locator("[data-progress]")).toBeVisible();
  });
  await test.step("2. «Ferma» la interrompe entro pochi secondi", async () => {
    await page.waitForTimeout(1500);
    const started = Date.now();
    await page.getByRole("button", { name: T("Ferma") }).click();
    await expect(page.locator("[data-progress]")).toBeHidden({ timeout: 20_000 });
    expect(Date.now() - started).toBeLessThan(20_000);
  });
  await test.step("3. L'app dice quante bozze ha salvato (quella a metà non si salva)", async () => {
    await expect(page.getByText(new RegExp(T("Generazione fermata: {n} bozze salvate.", { n: 0 }).replace("0", "\\d+").replace(/[.]/g, "\\.")))).toBeVisible();
    const st = await app.call<{ running: boolean; cancelled: boolean; made: number }>("generate_status");
    expect(st.running).toBe(false);
    expect(st.cancelled).toBe(true);
    expect(st.made).toBe(0);
    await expect(page.getByRole("button", { name: T("Genera bozze") })).toBeEnabled();
  });
});
