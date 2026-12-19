import { expect, L, T, test } from "./fixtures";

test("UC-002 Creare un nuovo istituto e il primo anno scolastico", async ({ page, app, shot }) => {
  await page.goto("/");
  await test.step("1. «Nuovo istituto» chiede il nome", async () => {
    await page.getByRole("button", { name: T("Nuovo istituto") }).click();
    await page.getByLabel(T("Nome dell'istituto")).fill("IC Rodari");
    await shot("nuovo-istituto");
  });
  await test.step("2. «Avanti» chiede dove salvare il file e apre l'istituto, ancora senza anni", async () => {
    await app.answerFile("rodari.campanella");
    await page.getByRole("button", { name: T("Avanti") }).click();
    await expect(page.locator("[data-school-name]")).toHaveText("IC Rodari");
    await expect(page.getByText(T("Nessun anno scolastico in questo istituto."))).toBeVisible();
  });
  await test.step("3. «Nuovo anno» crea un anno vuoto", async () => {
    await page.getByRole("button", { name: T("Nuovo anno") }).first().click();
    await page.getByLabel(T("Nome")).fill("2026/27");
    await expect(page.getByLabel(T("Dati di partenza"))).toHaveValue("");
    await page.getByRole("button", { name: T("Crea") }).click();
    await expect(page.getByText(T("Questo anno scolastico è ancora vuoto."))).toBeVisible();
  });
  await test.step("4. Con l'anno vuoto non si possono generare bozze, e l'app dice perché", async () => {
    await page.getByRole("button", { name: T("Bozze") }).click();
    await expect(page.getByRole("button", { name: T("Genera bozze") })).toBeDisabled();
    await expect(page.getByText(T("Non ci sono lezioni da mettere in orario in questo anno scolastico."))).toBeVisible();
  });
  await test.step("A1. Un file che esiste già non viene sovrascritto", async () => {
    await page.getByTitle(T("Chiudi istituto")).click();
    await page.getByRole("button", { name: T("Nuovo istituto") }).click();
    await page.getByLabel(T("Nome dell'istituto")).fill("Altro");
    await app.answerFile("rodari.campanella");
    await page.getByRole("button", { name: T("Avanti") }).click();
    await expect(page.getByText(L("esiste già", "already exists"))).toBeVisible();
    await expect(page.getByText(T("Benvenuto in Campanella"))).toBeVisible();
  });
  await test.step("A2. Annullando la scelta del file non succede nulla", async () => {
    await page.getByRole("button", { name: T("Nuovo istituto") }).click();
    await page.getByLabel(T("Nome dell'istituto")).fill("Altro");
    await page.getByRole("button", { name: T("Avanti") }).click();
    await expect(page.getByText(T("Benvenuto in Campanella"))).toBeVisible();
    expect(await app.call("school")).toBeNull();
  });
});
