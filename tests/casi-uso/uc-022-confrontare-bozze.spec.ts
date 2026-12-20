import { expect, L, openDemo, T, test } from "./fixtures";

test("UC-022 Confrontare due bozze", async ({ page, app, shot }) => {
  await openDemo(page, app);
  await app.call("ai_key_set", { key: "chiave-di-prova" });
  await page.reload();
  await test.step("1. In Bozze, «Confronta»: la bozza scelta e un'altra, fianco a fianco", async () => {
    await page.getByRole("button", { name: T("Bozze") }).click();
    await page.locator("[data-draft='1']").click();
    await page.getByRole("button", { name: T("Confronta"), exact: true }).click();
    await expect(page.getByLabel(T("Bozza A"))).toHaveValue(await page.locator("[data-draft='1']").getAttribute("data-draft-id").then(String));
    await expect(page.locator("[data-compare]")).toContainText(L("in un posto diverso", "in another place"));
  });
  await test.step("2. Solo i docenti che cambiano, con chi ci guadagna (verde) e chi ci perde (rosso)", async () => {
    const rows = page.locator("[data-compare-teachers] tbody tr");
    await expect(rows.first()).toBeVisible();
    await expect(rows.first()).toContainText("→");
    await shot("confronto-bozze");
  });
  await test.step("3. «Riassumi con l'AI»: un riassunto a parole, con i nomi al loro posto", async () => {
    await page.getByRole("button", { name: T("Riassumi con l'AI") }).click();
    const summary = page.locator("[data-compare-summary]");
    await expect(summary).toContainText("A ≈ B");
    await expect(summary.locator("li").first()).not.toContainText(/\bD\d+\b/);
    const body = JSON.stringify(app.aiRequests().at(-1)!.body);
    const first = await page.locator("[data-compare-teachers] tbody tr td").first().textContent();
    expect(body).not.toContain(first!);
  });
  await test.step("A1. Una bozza con sé stessa: per i docenti sono uguali", async () => {
    const a = await page.getByLabel(T("Bozza A")).inputValue();
    await page.getByLabel(T("Bozza B")).selectOption(a);
    await expect(page.getByText(T("Per i docenti le due bozze sono uguali."))).toBeVisible();
    await expect(page.getByRole("button", { name: T("Riassumi con l'AI") })).toBeDisabled();
  });
});
