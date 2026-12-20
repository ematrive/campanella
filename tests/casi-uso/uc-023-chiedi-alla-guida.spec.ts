import { expect, L, T, test } from "./fixtures";

test("UC-023 Chiedere alla guida", async ({ page, app, shot }) => {
  await app.call("ai_key_set", { key: "chiave-di-prova" });
  await page.goto("/");
  await test.step("1. Nella guida, «Chiedi alla guida»: la domanda, e la risposta presa dal manuale", async () => {
    await page.getByRole("button", { name: T("Leggi la guida") }).click();
    await page.getByRole("button", { name: T("Chiedi alla guida") }).click();
    await page.getByLabel(T("La tua domanda")).fill(L("Come faccio a dare il sabato libero a un docente?", "How do I give a teacher Saturday off?"));
    await page.getByRole("button", { name: T("Chiedi"), exact: true }).click();
    await expect(page.locator("[data-answer]")).toContainText(L("Nuova regola", "New rule"));
    await shot("chiedi-alla-guida");
  });
  await test.step("2. All'AI arrivano il manuale (senza immagini) e la domanda", async () => {
    const sent = app.aiRequests().at(-1)!.body.messages[1].content;
    expect(sent).toContain("=== 04-regole.md ===");
    expect(sent).not.toContain("![");
    expect(sent).toContain(L("Domanda: Come faccio a dare il sabato libero", "Domanda: How do I give a teacher Saturday off"));
  });
  await test.step("3. Il link nella risposta apre il capitolo", async () => {
    await page.locator("[data-answer] a").first().click();
    await expect(page.locator(".prose h1").first()).toHaveText(L("Le regole dei docenti", "Teachers' rules"));
  });
  await test.step("A1. Senza chiave: la guida dice dove inserirla", async () => {
    await page.keyboard.press("Escape");
    await app.call("ai_key_set", { key: null });
    await page.reload();
    await page.getByRole("button", { name: T("Leggi la guida") }).click();
    await page.getByRole("button", { name: T("Chiedi alla guida") }).click();
    await expect(page.getByText(T("Per usare l'AI serve una chiave di OpenRouter: inseriscila nelle Impostazioni (la rotella in alto)."))).toBeVisible();
    await expect(page.getByRole("button", { name: T("Chiedi"), exact: true })).toBeDisabled();
  });
});
