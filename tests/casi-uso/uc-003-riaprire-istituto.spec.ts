import { writeFileSync } from "node:fs";
import path from "node:path";
import { expect, L, openSample, T, test } from "./fixtures";

test("UC-003 Riaprire un istituto", async ({ page, app, shot }) => {
  const file = path.join(app.dir, "esempio.campanella");
  await openSample(page, app);
  await test.step("1. Chiuso l'istituto, compare tra gli «Aperti di recente»", async () => {
    await page.getByTitle(T("Chiudi istituto")).click();
    const recent = page.getByRole("list", { name: T("Aperti di recente") });
    await expect(recent).toContainText(T("Istituto comprensivo di esempio"));
    await expect(recent).toContainText(file);
    await shot("recenti");
  });
  await test.step("2. Un clic sull'elenco lo riapre", async () => {
    await page.getByRole("list", { name: T("Aperti di recente") }).getByRole("button", { name: new RegExp(T("Istituto comprensivo di esempio")) }).click();
    await expect(page.locator("[data-school-name]")).toHaveText(T("Istituto comprensivo di esempio"));
  });
  await test.step("3. Al riavvio dell'app si riapre l'ultimo istituto", async () => {
    await app.call("school_close");
    await page.reload();
    await expect(page.locator("[data-school-name]")).toHaveText(T("Istituto comprensivo di esempio"));
  });
  await test.step("4. «Apri istituto…» apre un file scelto dall'utente", async () => {
    await page.getByTitle(T("Chiudi istituto")).click();
    await app.answerFile(file);
    await page.getByRole("button", { name: T("Apri istituto…") }).click();
    await expect(page.locator("[data-school-name]")).toHaveText(T("Istituto comprensivo di esempio"));
  });
  await test.step("E1. Un file che non è di Campanella viene rifiutato", async () => {
    await page.getByTitle(T("Chiudi istituto")).click();
    const other = path.join(app.dir, "appunti.campanella");
    writeFileSync(other, "non sono un istituto");
    await app.answerFile(other);
    await page.getByRole("button", { name: T("Apri istituto…") }).click();
    await expect(page.getByText(L("non è un archivio di Campanella", "is not a Campanella file"))).toBeVisible();
    await expect(page.getByText(T("Benvenuto in Campanella"))).toBeVisible();
  });
  await test.step("A1. Un istituto si toglie dall'elenco dei recenti (il file resta)", async () => {
    const recent = page.getByRole("list", { name: T("Aperti di recente") });
    await recent.locator("li").first().hover();
    await recent.getByTitle(T("Togli dall'elenco")).first().click();
    await expect(page.getByRole("list", { name: T("Aperti di recente") })).toHaveCount(0);
  });
});
