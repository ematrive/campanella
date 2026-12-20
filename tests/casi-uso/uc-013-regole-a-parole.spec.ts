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
  await test.step("2. In Impostazioni si inserisce la chiave (va nel portachiavi) e si sceglie il modello", async () => {
    await page.getByTitle(T("Impostazioni")).click();
    await page.getByLabel(T("Chiave di OpenRouter (regole scritte a parole)")).fill("chiave-di-prova");
    await page.getByRole("button", { name: T("Salva") }).click();
    await expect(page.getByText(T("Chiave inserita."))).toBeVisible();
    const model = page.getByLabel(T("Modello dell'AI"));
    await expect(model).toHaveValue("anthropic/claude-haiku-5.5");
    await model.selectOption("mistralai/mistral-5-flash");
    await shot("impostazioni-ai");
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
    await expect(page.locator("[data-ai-answer]")).toContainText(T("Inviato a {model}:", { model: "mistralai/mistral-5-flash" }));
    const sent = app.aiRequests().at(-1)!;
    expect(sent.body.model).toBe("mistralai/mistral-5-flash");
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
  await test.step("A1. Un altro modello di OpenRouter, scritto a mano: un nome non valido è rifiutato", async () => {
    await page.getByRole("button", { name: T("Annulla") }).click();
    await page.getByTitle(T("Impostazioni")).click();
    await page.getByRole("button", { name: T("Togli la chiave") }).click();
    await page.getByLabel(T("Chiave di OpenRouter (regole scritte a parole)")).fill("chiave-di-prova");
    await page.getByRole("button", { name: T("Salva") }).click();
    await page.getByLabel(T("Modello dell'AI")).selectOption({ label: T("Altro modello di OpenRouter…") });
    const name = page.getByLabel(T("Nome del modello su OpenRouter"));
    await name.fill("mistral");
    await name.blur();
    await page.getByRole("button", { name: T("Chiudi"), exact: true }).click();
    await page.getByRole("button", { name: T("Scrivi a parole") }).click();
    await page.getByRole("dialog").getByLabel(T("Docente")).selectOption({ label: "Anna Bellandi" });
    await page.getByLabel(T("Cosa chiede")).fill(sentence);
    const before = app.aiRequests().length;
    await page.getByRole("button", { name: T("Proponi le regole") }).click();
    await expect(page.getByText(L("«mistral» non è un modello di OpenRouter", "“mistral” is not an OpenRouter model"))).toBeVisible();
    expect(app.aiRequests().length).toBe(before);
    await page.getByRole("button", { name: T("Annulla") }).click();
    await page.getByTitle(T("Impostazioni")).click();
    await expect(page.getByLabel(T("Nome del modello su OpenRouter"))).toHaveValue("mistral");
    await page.getByLabel(T("Nome del modello su OpenRouter")).fill("google/gemini-3.8-flash");
    await page.getByLabel(T("Nome del modello su OpenRouter")).blur();
    await page.getByRole("button", { name: T("Chiudi"), exact: true }).click();
    await page.getByRole("button", { name: T("Scrivi a parole") }).click();
    await page.getByRole("dialog").getByLabel(T("Docente")).selectOption({ label: "Anna Bellandi" });
    await page.getByLabel(T("Cosa chiede")).fill(sentence);
    await page.getByRole("button", { name: T("Proponi le regole") }).click();
    await expect(page.locator("[data-proposal]")).toHaveCount(1);
    expect(app.aiRequests().at(-1)!.body.model).toBe("google/gemini-3.8-flash");
  });
});
