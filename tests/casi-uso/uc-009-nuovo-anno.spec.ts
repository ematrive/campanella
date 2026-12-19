import { expect, openSample, T, test } from "./fixtures";

test("UC-009 Preparare il nuovo anno scolastico copiando il precedente", async ({ page, app, shot }) => {
  await openSample(page, app);
  const summary = () => page.getByText(/plessi ·|sites ·/);
  const before = await summary().textContent();
  await test.step("1. «Nuovo anno» propone il nome dell'anno dopo e la copia dei dati dell'ultimo", async () => {
    await page.getByRole("button", { name: T("Nuovo anno") }).click();
    await expect(page.getByLabel(T("Nome"))).toHaveValue("2027/28");
    await expect(page.getByLabel(T("Dati di partenza")).locator("option:checked")).toHaveText(T("Copia dei dati del {name}", { name: "2026/27" }));
    await shot("nuovo-anno");
    await page.getByRole("button", { name: T("Crea") }).click();
  });
  await test.step("2. Il nuovo anno ha gli stessi dati, ma nessuna bozza e nessun orario", async () => {
    await expect(page.getByLabel(T("Anno scolastico")).locator("option:checked")).toHaveText("2027/28");
    await expect(summary()).toHaveText(before!);
    await page.getByRole("button", { name: T("Bozze") }).click();
    await expect(page.getByText(T("Nessuna bozza per ora."))).toBeVisible();
    await page.getByRole("button", { name: T("Orario definitivo") }).click();
    await expect(page.getByText(T("Non c'è ancora un orario definitivo: genera le bozze e scegline una."))).toBeVisible();
  });
  await test.step("3. Gli anni sono in ordine dal più recente; l'anno precedente resta com'era", async () => {
    await expect(page.getByLabel(T("Anno scolastico")).locator("option")).toHaveText(["2027/28", "2026/27"]);
    await page.getByLabel(T("Anno scolastico")).selectOption({ label: "2026/27" });
    await page.getByRole("button", { name: T("Dati") }).click();
    await expect(summary()).toHaveText(before!);
  });
  await test.step("A1. Un anno si rinomina; due anni non possono avere lo stesso nome", async () => {
    await page.getByLabel(T("Anno scolastico")).selectOption({ label: "2027/28" });
    await page.getByTitle(T("Rinomina anno scolastico")).click();
    await page.getByLabel(T("Nome")).fill("2026/27");
    await page.getByRole("button", { name: T("Salva") }).click();
    await expect(page.getByText(/esiste già|already exists/)).toBeVisible();
    await page.getByLabel(T("Nome")).fill("2027/28 prova");
    await page.getByRole("button", { name: T("Salva") }).click();
    await expect(page.getByLabel(T("Anno scolastico")).locator("option:checked")).toHaveText("2027/28 prova");
  });
  await test.step("A2. Un anno si elimina dopo conferma", async () => {
    await app.answerNo();
    await page.getByTitle(T("Elimina anno scolastico")).click();
    await expect(page.getByLabel(T("Anno scolastico")).locator("option")).toHaveCount(2);
    await page.getByTitle(T("Elimina anno scolastico")).click();
    await expect(page.getByLabel(T("Anno scolastico")).locator("option")).toHaveText(["2026/27"]);
  });
});
