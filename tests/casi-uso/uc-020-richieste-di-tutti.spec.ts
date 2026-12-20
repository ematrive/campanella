import { expect, L, openDemo, T, test } from "./fixtures";

test("UC-020 Le richieste di tutti i docenti in una volta", async ({ page, app, shot }) => {
  await openDemo(page, app);
  const text = L(
    "Bellandi: vorrebbe il venerdì libero\nPaolo Conti: il lunedì non prima delle 10, e la palestra sempre al mattino\nMario Bianchi: il venerdì libero",
    "Bellandi: would like Friday off\nPaolo Conti: not before 10 on Monday, and the gym always in the morning\nMario Bianchi: Friday off",
  );
  await test.step("1. La chiave di OpenRouter è nelle Impostazioni", async () => {
    await page.getByTitle(T("Impostazioni")).click();
    await page.getByLabel(T("Chiave di OpenRouter (regole scritte a parole)")).fill("chiave-di-prova");
    await page.getByRole("dialog").getByRole("button", { name: T("Salva"), exact: true }).click();
    await page.getByRole("button", { name: T("Chiudi"), exact: true }).click();
  });
  await test.step("2. Si incollano le richieste di tutti: l'AI propone le regole docente per docente", async () => {
    await page.getByRole("button", { name: T("Dati") }).click();
    await page.locator("[data-part='rules']").click();
    await page.getByRole("button", { name: T("Richieste di tutti") }).click();
    await page.getByLabel(T("Le richieste, come le hai ricevute")).fill(text);
    await page.getByRole("button", { name: T("Proponi le regole") }).click();
    const bellandi = page.locator("[data-batch-teacher='Anna Bellandi']");
    const conti = page.locator("[data-batch-teacher='Paolo Conti']");
    await expect(conti).toContainText(L("Paolo Conti: non disponibile il lunedì fino alle 10:00", "Paolo Conti: not available on Monday until 10:00"));
    await expect(conti.locator("[data-unsupported]")).toContainText(L("palestra", "gym"));
    await expect(conti.locator("input[type=checkbox]")).toBeChecked();
    await shot("richieste-di-tutti");
    await test.step("La regola che c'è già è segnata e non spuntata", async () => {
      await expect(bellandi).toContainText(T("c'è già"));
      await expect(bellandi.locator("input[type=checkbox]")).not.toBeChecked();
    });
    await test.step("Chi non è tra i docenti resta a parte", async () => {
      await expect(page.locator("[data-unassigned]")).toContainText("Mario Bianchi");
    });
  });
  await test.step("3. All'AI non arrivano i nomi: al loro posto i codici D1, D2…", async () => {
    const body = JSON.stringify(app.aiRequests().at(-1)!.body);
    expect(body).not.toContain("Bellandi");
    expect(body).not.toContain("Conti");
    await expect(page.locator("[data-sent]")).toContainText(/D\d+: /);
  });
  await test.step("4. Si aggiungono le regole spuntate, con le parole del docente come nota", async () => {
    await page.getByRole("button", { name: T("Aggiungi 1 regola") }).click();
    await expect(page.getByText(T("Regole aggiunte: {n}.", { n: 1 }))).toBeVisible();
    const rule = page.locator("[data-rule]").filter({ hasText: L("Paolo Conti: non disponibile il lunedì fino alle 10:00", "Paolo Conti: not available on Monday until 10:00") });
    await expect(rule).toContainText(L("il lunedì non prima delle 10", "not before 10 on Monday"));
    await expect(rule.locator(".badge")).toHaveText(T("Obbligatoria"));
  });
});
