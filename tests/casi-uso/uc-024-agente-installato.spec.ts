import { expect, L, openDemo, T, test } from "./fixtures";

test("UC-024 Usare un agente installato al posto di OpenRouter", async ({ page, app, shot }) => {
  await openDemo(page, app);
  await test.step("1. In Impostazioni l'app mostra gli agenti trovati sul computer", async () => {
    await page.getByTitle(T("Impostazioni")).click();
    await expect(page.locator("[data-agent='claude']")).toContainText("2.1.0");
    await expect(page.locator("[data-agent='codex']")).toContainText(T("non installato"));
    await expect(page.locator("[data-agent='codex'] input")).toBeDisabled();
  });
  await test.step("2. Si sceglie Claude Code (niente chiave) e «Prova» dice che risponde", async () => {
    await page.locator("[data-agent='claude'] input").check();
    await expect(page.getByLabel(T("Chiave di OpenRouter (regole scritte a parole)"))).toHaveCount(0);
    await page.getByRole("button", { name: T("Prova"), exact: true }).click();
    await expect(page.getByText(T("{model} risponde.", { model: "Claude Code" }))).toBeVisible();
    await shot("motore-ai");
    await page.getByRole("button", { name: T("Chiudi"), exact: true }).click();
  });
  await test.step("3. Le regole a parole passano dall'agente, senza nomi", async () => {
    await page.getByRole("button", { name: T("Dati") }).click();
    await page.locator("[data-part='rules']").click();
    await page.getByRole("button", { name: T("Scrivi a parole") }).click();
    await page.getByRole("dialog").getByLabel(T("Docente")).selectOption({ label: "Anna Bellandi" });
    await page.getByLabel(T("Cosa chiede")).fill(L("La Bellandi il lunedì non può prima delle 10", "Bellandi cannot come before 10 on Monday"));
    await page.getByRole("button", { name: T("Proponi le regole") }).click();
    await expect(page.locator("[data-proposal]")).toHaveCount(1);
    await expect(page.locator("[data-ai-answer]")).toContainText(T("Inviato a {model}:", { model: "Claude Code" }));
    const sent = app.aiRequests().at(-1)!;
    expect(sent.body.agent).toBe("claude");
    expect(JSON.stringify(sent.body)).not.toContain("Bellandi");
  });
});
