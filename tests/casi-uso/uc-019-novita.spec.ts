import { expect, L, T, test } from "./fixtures";

const SEEN = "campanella:seen-version";

test("UC-019 Le novità dopo un aggiornamento", async ({ page, shot }) => {
  await test.step("A1. Primo avvio in assoluto: nessuna finestra delle novità", async () => {
    await page.goto("/");
    await expect(page.getByText(T("Benvenuto in Campanella"))).toBeVisible();
    await expect(page.locator("[data-news]")).toHaveCount(0);
  });
  await test.step("1. Dopo un aggiornamento (prima c'era la 0.0.9): le novità delle versioni nuove", async () => {
    await page.evaluate((k) => localStorage.setItem(k, "0.0.9"), SEEN);
    await page.reload();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: T("Novità di questo aggiornamento") })).toBeVisible();
    await expect(page.locator("[data-release='0.1.0']")).toContainText(L("Versione 0.1.0", "Version 0.1.0"));
    await expect(page.locator("[data-release='0.1.0']")).toContainText(L("Backup e ripristino", "Backup and restore"));
    await shot("novita");
    await dialog.getByRole("button", { name: T("Chiudi"), exact: true }).click();
    await expect(page.locator("[data-news]")).toHaveCount(0);
  });
  await test.step("2. Al riavvio non ricompare", async () => {
    await page.reload();
    await expect(page.getByText(T("Benvenuto in Campanella"))).toBeVisible();
    await expect(page.locator("[data-news]")).toHaveCount(0);
  });
  await test.step("3. Da Impostazioni, «Novità» mostra tutte le versioni", async () => {
    await page.getByTitle(T("Impostazioni")).click();
    await page.getByRole("button", { name: T("Novità"), exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("heading", { name: T("Novità"), exact: true })).toBeVisible();
    await expect(page.locator("[data-release='0.1.0']")).toBeVisible();
  });
});
