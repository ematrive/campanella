import { expect, generate, openSample, T, test } from "./fixtures";

test("UC-006 Scegliere la bozza che diventa l'orario definitivo", async ({ page, app, shot }) => {
  await openSample(page, app);
  await test.step("Precondizione: due bozze generate", async () => {
    await generate(page, 2);
    await expect(page.locator("[data-draft]")).toHaveCount(2);
  });
  await test.step("1. Senza scelta, la scheda «Orario definitivo» invita a scegliere una bozza", async () => {
    await page.getByRole("button", { name: T("Orario definitivo"), exact: true }).click();
    await expect(page.getByText(T("Non c'è ancora un orario definitivo: genera le bozze e scegline una."))).toBeVisible();
    await page.getByRole("button", { name: T("Vai alle bozze") }).click();
  });
  await test.step("2. «Scegli come definitivo» sulla bozza 2", async () => {
    await page.locator("[data-draft='2']").click();
    await page.getByRole("button", { name: T("Scegli come definitivo") }).click();
    await expect(page.getByText(T("Bozza scelta come orario definitivo."))).toBeVisible();
    await expect(page.locator("[data-draft='2']")).toContainText(T("Definitivo"));
    await expect(page.getByRole("button", { name: T("È l'orario definitivo") })).toBeDisabled();
  });
  await test.step("3. La scheda «Orario definitivo» lo mostra con i suoi avvisi", async () => {
    await page.getByRole("button", { name: T("Orario definitivo"), exact: true }).click();
    await expect(page.getByRole("heading", { name: T("Orario definitivo {name}", { name: "2026/27" }) })).toBeVisible();
    await expect(page.locator("[data-week]")).toBeVisible();
    await shot("definitivo");
  });
  await test.step("4. Riaperto l'istituto, l'orario definitivo è ancora lì", async () => {
    await page.reload();
    await expect(page.getByRole("heading", { name: T("Orario definitivo {name}", { name: "2026/27" }) })).toBeVisible();
  });
  await test.step("A1. Scegliendo un'altra bozza l'app chiede conferma; con «Annulla» non cambia nulla", async () => {
    await page.getByRole("button", { name: T("Bozze") }).click();
    await page.locator("[data-draft='1']").click();
    await app.answerNo();
    await page.getByRole("button", { name: T("Scegli come definitivo") }).click();
    await expect(page.locator("[data-draft='2']")).toContainText(T("Definitivo"));
    await expect(page.locator("[data-draft='1']")).not.toContainText(T("Definitivo"));
  });
  await test.step("A2. Confermando, il definitivo diventa la bozza 1", async () => {
    await page.getByRole("button", { name: T("Scegli come definitivo") }).click();
    await expect(page.locator("[data-draft='1']")).toContainText(T("Definitivo"));
    await expect(page.locator("[data-draft='2']")).not.toContainText(T("Definitivo"));
  });
  await test.step("A3. «Togli definitivo» lo toglie; le bozze restano", async () => {
    await page.getByRole("button", { name: T("Orario definitivo"), exact: true }).click();
    await page.getByRole("button", { name: T("Togli definitivo") }).click();
    await expect(page.getByText(T("Non c'è ancora un orario definitivo: genera le bozze e scegline una."))).toBeVisible();
    await page.getByRole("button", { name: T("Vai alle bozze") }).click();
    await expect(page.locator("[data-draft]")).toHaveCount(2);
  });
});
