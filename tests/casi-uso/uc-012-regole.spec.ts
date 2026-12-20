import { expect, firstYear, L, openDemo, T, test } from "./fixtures";

interface Final {
  final: { counts: { blocking: number; serious: number; score: number } };
}

test("UC-012 Le regole dei docenti, con i moduli", async ({ page, app, shot }) => {
  await openDemo(page, app);
  const year = await firstYear(app);
  const before = (await app.call<Final>("year", { id: year })).final.counts;
  await test.step("1. «Regole» elenca le regole in parole, con quanto contano e perché", async () => {
    await page.getByRole("button", { name: T("Dati") }).click();
    await page.locator("[data-part='rules']").click();
    await expect(page.locator("[data-rule]").first()).toBeVisible();
    await expect(page.locator("[data-rule]").filter({ hasText: "Lucía Fernández" }).first()).toContainText(L("Lunedì, martedì e mercoledì è all'IC di Borgonuovo.", "Lunedì, martedì e mercoledì è all'IC di Borgonuovo."));
    await shot("regole");
  });
  await test.step("2. Si filtra per docente", async () => {
    await page.getByLabel(T("Docente")).selectOption({ label: "Paolo Conti" });
    await expect(page.locator("[data-rule]")).toHaveCount(1);
    await expect(page.locator("[data-rule]")).toContainText(L("Paolo Conti: non disponibile il lunedì dalle 8:00 alle 9:00", "Paolo Conti: not available on Monday from 8:00 to 9:00"));
  });
  await test.step("3. «Nuova regola»: docente, tipo, valore, quanto conta, perché", async () => {
    await page.getByLabel(T("Docente")).selectOption({ label: "Paola Gentile" });
    await page.getByRole("button", { name: T("Nuova regola") }).click();
    await expect(page.locator("#rule-teacher")).toHaveValue("gentile");
    await page.locator("#rule-day").selectOption("1");
    await page.locator("#rule-weight").selectOption("hard");
    await page.getByLabel(T("Perché (facoltativo)")).fill("Il martedì è in un'altra scuola");
    await shot("regola-nuova");
    await page.getByRole("button", { name: T("Salva") }).click();
    await expect(page.locator("[data-rule]").filter({ hasText: L("Paola Gentile: non disponibile il martedì", "Paola Gentile: not available on Tuesday") })).toContainText("Il martedì è in un'altra scuola");
  });
  await test.step("4. Gli avvisi dell'orario definitivo seguono subito la regola nuova", async () => {
    const after = (await app.call<Final>("year", { id: year })).final.counts;
    expect(after.blocking).toBeGreaterThan(before.blocking);
  });
  await test.step("5. Una regola si modifica: per esempio diventa una preferenza", async () => {
    const rule = page.locator("[data-rule]").filter({ hasText: L("non disponibile il martedì", "not available on Tuesday") });
    await rule.getByTitle(T("Modifica")).click();
    await page.locator("#rule-weight").selectOption("low");
    await page.getByRole("button", { name: T("Salva") }).click();
    await expect(rule.locator(".badge")).toHaveText(T("Preferenza"));
    const after = (await app.call<Final>("year", { id: year })).final.counts;
    expect(after.blocking).toBe(before.blocking);
  });
  await test.step("6. Una regola si elimina, con conferma", async () => {
    const n = await page.locator("[data-rule]").count();
    await page.locator("[data-rule]").filter({ hasText: L("non disponibile il martedì", "not available on Tuesday") }).getByTitle(T("Elimina regola")).click();
    await expect(page.locator("[data-rule]")).toHaveCount(n - 1);
  });
  await test.step("A1. Altri tipi: massimo di ore di fila, giorni liberi scelti tra alcuni giorni", async () => {
    await page.getByRole("button", { name: T("Nuova regola") }).click();
    await page.locator("#rule-type").selectOption("max_consecutive");
    await page.locator("#rule-n").fill("3");
    await page.getByRole("button", { name: T("Salva") }).click();
    await expect(page.locator("[data-rule]").filter({ hasText: L("Paola Gentile: al massimo 3 ore di fila", "Paola Gentile: at most 3 periods in a row") })).toBeVisible();
    await page.getByRole("button", { name: T("Nuova regola") }).click();
    await page.locator("#rule-type").selectOption("free_days");
    await page.getByLabel(L("Sab", "Sat"), { exact: true }).check();
    await page.getByRole("button", { name: T("Salva") }).click();
    await expect(page.locator("[data-rule]").filter({ hasText: L("Paola Gentile: il sabato libero", "Paola Gentile: Saturday off") })).toBeVisible();
  });
  await test.step("E1. Una fascia oraria che finisce prima di cominciare non si salva", async () => {
    await page.getByRole("button", { name: T("Nuova regola") }).click();
    await page.getByLabel(T("Tutto il giorno")).uncheck();
    await page.getByLabel(T("Dalle"), { exact: true }).fill("11:00");
    await page.getByLabel(T("Alle"), { exact: true }).fill("09:00");
    await page.getByRole("button", { name: T("Salva") }).click();
    await expect(page.getByText(T("La fascia oraria finisce prima di cominciare."))).toBeVisible();
  });
});
