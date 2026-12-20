import { expect, L, openDemo, T, test } from "./fixtures";

test("UC-013 Le regole scritte a parole, trasformate dall'AI", async ({ page, app, shot }) => {
  await openDemo(page, app);
  await page.getByRole("button", { name: T("Dati") }).click();
  await page.locator("[data-part='rules']").click();
  const sentence = L("La Bellandi il lunedì non può prima delle 10 e vorrebbe uscire presto il martedì", "Bellandi cannot come before 10 on Monday and would like to leave early on Tuesday");
  await test.step("1. Senza chiave di OpenRouter l'app dice dove inserirla", async () => {
    await page.getByRole("button", { name: T("Scrivi a parole") }).click();
    await expect(page.getByText(T("Per usare l'AI serve una chiave di OpenRouter: inseriscila nelle Impostazioni (la rotella in alto)."))).toBeVisible();
    await expect(page.getByRole("button", { name: T("Proponi le regole") })).toBeDisabled();
    await page.getByRole("button", { name: T("Annulla") }).click();
  });
  await test.step("2. In Impostazioni si inserisce la chiave (va nel portachiavi)", async () => {
    await page.getByTitle(T("Impostazioni")).click();
    await page.getByLabel(T("Chiave di OpenRouter (regole scritte a parole)")).fill("chiave-di-prova");
    await page.getByRole("button", { name: T("Salva") }).click();
    await expect(page.getByText(T("Chiave inserita."))).toBeVisible();
    await page.getByRole("button", { name: T("Chiudi"), exact: true }).click();
  });
  await test.step("3. Docente e richiesta come la direbbe lui: l'AI propone le regole", async () => {
    await page.getByRole("button", { name: T("Scrivi a parole") }).click();
    await page.getByRole("dialog").getByLabel(T("Docente")).selectOption({ label: "Anna Bellandi" });
    await page.getByLabel(T("Cosa chiede")).fill(sentence);
    await page.getByRole("button", { name: T("Proponi le regole") }).click();
    await expect(page.locator("[data-proposal]")).toHaveCount(1);
    await expect(page.locator("[data-proposal]")).toContainText(L("Anna Bellandi: non disponibile il lunedì fino alle 10:00", "Anna Bellandi: not available on Monday until 10:00"));
    await expect(page.locator("[data-unsupported]")).toContainText(L("uscire presto", "leaving early"));
    await shot("regole-a-parole");
  });
  await test.step("4. All'AI non arrivano i nomi: l'app mostra cosa ha inviato", async () => {
    await expect(page.locator("[data-ai-answer]")).toContainText("[DOCENTE]");
    const sent = app.aiRequests().at(-1)!;
    const text = JSON.stringify(sent.body);
    expect(text).not.toContain("Bellandi");
    expect(text).not.toContain("Anna");
    expect(text).toContain("[DOCENTE]");
  });
  await test.step("5. Si sceglie quanto conta e si aggiunge: la frase resta come nota", async () => {
    await page.locator("[data-proposal] select").selectOption("high");
    await page.getByRole("button", { name: T("Aggiungi 1 regola") }).click();
    await expect(page.getByText(T("Regole aggiunte: {n}.", { n: 1 }))).toBeVisible();
    const rule = page.locator("[data-rule]").filter({ hasText: L("Anna Bellandi: non disponibile il lunedì fino alle 10:00", "Anna Bellandi: not available on Monday until 10:00") });
    await expect(rule).toContainText(sentence);
    await expect(rule.locator(".badge")).toHaveText(T("Importante"));
  });
  await test.step("E1. Una chiave rifiutata da OpenRouter: l'app lo dice", async () => {
    await page.getByTitle(T("Impostazioni")).click();
    await page.getByRole("button", { name: T("Togli la chiave") }).click();
    await page.getByLabel(T("Chiave di OpenRouter (regole scritte a parole)")).fill("sbagliata");
    await page.getByRole("button", { name: T("Salva") }).click();
    await page.getByRole("button", { name: T("Chiudi"), exact: true }).click();
    await page.getByRole("button", { name: T("Scrivi a parole") }).click();
    await page.getByRole("dialog").getByLabel(T("Docente")).selectOption({ label: "Anna Bellandi" });
    await page.getByLabel(T("Cosa chiede")).fill(sentence);
    await page.getByRole("button", { name: T("Proponi le regole") }).click();
    await expect(page.getByText(L("OpenRouter rifiuta la chiave", "OpenRouter refuses the key"))).toBeVisible();
  });
});
