import { expect, L, openDemo, T, test } from "./fixtures";

test("UC-025 L'assistente, in ogni pagina", async ({ page, app, shot }) => {
  await openDemo(page, app);
  const column = page.locator("[data-assistant]");
  const answer = column.locator("[data-message='assistant']").last();
  const ask = async (q: string) => {
    await column.getByLabel(T("Scrivi all'assistente")).fill(q);
    await column.getByTitle(T("Invia")).click();
  };
  await test.step("1. «Assistente» nell'intestazione apre la colonna, che resta aperta cambiando pagina", async () => {
    await page.getByRole("button", { name: T("Assistente"), exact: true }).click();
    await expect(column).toBeVisible();
    await page.getByRole("button", { name: T("Dati") }).click();
    await page.locator("[data-part='rules']").click();
    await expect(column).toBeVisible();
  });
  await test.step("A2. Senza AI la colonna dice cosa manca; inserita la chiave, si può scrivere subito", async () => {
    const missing = column.getByText(T("Per usare l'AI serve una chiave di OpenRouter: inseriscila nelle Impostazioni (la rotella in alto)."));
    await expect(missing).toBeVisible();
    await page.getByTitle(T("Impostazioni")).click();
    await page.getByLabel(T("Chiave di OpenRouter (regole scritte a parole)")).fill("chiave-di-prova");
    await page.getByRole("button", { name: T("Salva") }).click();
    await page.getByRole("button", { name: T("Chiudi"), exact: true }).click();
    await expect(missing).toHaveCount(0);
  });
  await test.step("2. Una domanda su un docente in vista: la risposta sa dove sei; i nomi partono come codici", async () => {
    await page.getByRole("main").getByLabel(T("Docente")).selectOption({ label: "Anna Bellandi" });
    await ask(L("Come faccio a dire che Anna Bellandi il lunedì non può prima delle 10?", "How do I say that Anna Bellandi cannot come before 10 on Monday?"));
    await expect(answer).toContainText(L("Per Anna Bellandi usa Nuova regola", "For Anna Bellandi use New rule"));
    const sent = JSON.stringify(app.aiRequests().at(-1)!.body);
    expect(sent).toContain("Pagina: Dati.");
    expect(sent).not.toContain("Bellandi");
    expect(sent).toContain("Docente in vista");
    await shot("assistente");
  });
  await test.step("3. La regola proposta si aggiunge solo con un clic", async () => {
    const rule = page.locator("[data-rule]").filter({ hasText: L("Anna Bellandi: non disponibile il lunedì fino alle 10:00", "Anna Bellandi: not available on Monday until 10:00") });
    await expect(rule).toHaveCount(0);
    await answer.getByRole("button", { name: T("Aggiungi 1 regola") }).click();
    await expect(answer).toContainText(T("Aggiunte."));
    await expect(rule).toHaveCount(1);
  });
  await test.step("4. «Leggi …» apre il capitolo della guida", async () => {
    await answer.locator("[data-action='open_chapter']").click();
    await expect(page.locator(".prose h1").first()).toHaveText(L("Le regole dei docenti", "Teachers' rules"));
    await page.keyboard.press("Escape");
  });
  await test.step("5. Sull'orario definitivo, una domanda sugli avvisi porta a «Risolvi gli avvisi»", async () => {
    await page.getByRole("button", { name: T("Orario definitivo") }).click();
    await ask(L("Come tolgo gli avvisi gravi?", "How do I remove the serious warnings?"));
    await expect(answer).toContainText(L("Risolvi gli avvisi", "Solve the warnings"));
    expect(JSON.stringify(app.aiRequests().at(-1)!.body)).toContain("Pagina: Orario definitivo.");
    await answer.locator("[data-action='open_remedies']").click();
    await expect(page.getByRole("dialog").getByRole("heading", { name: T("Risolvi gli avvisi") })).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: T("Chiudi"), exact: true }).click();
  });
  await test.step("A1. Nella guida, «Chiedi alla guida» apre l'assistente; «Nuova conversazione» la azzera", async () => {
    await column.getByTitle(T("Chiudi l'assistente")).click();
    await expect(column).toHaveCount(0);
    await page.getByTitle(T("Guida")).click();
    await page.getByRole("button", { name: T("Chiedi alla guida") }).click();
    await expect(column).toBeVisible();
    await expect(column.locator("[data-message]")).toHaveCount(4);
    await column.getByTitle(T("Nuova conversazione")).click();
    await expect(column.locator("[data-message]")).toHaveCount(0);
  });
});
