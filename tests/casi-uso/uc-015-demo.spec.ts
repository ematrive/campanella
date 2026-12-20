import { expect, firstYear, L, openDemo, T, test } from "./fixtures";

test("UC-015 La demo per presentare l'app ai docenti", async ({ page, app, shot }) => {
  await test.step("1. «Demo per i docenti» crea l'istituto di Valfiorita, con l'orario già pronto", async () => {
    await page.goto("/");
    await openDemo(page, app);
    await expect(page.getByRole("heading", { name: T("Orario definitivo {name}", { name: "2026/27" }) })).toBeVisible();
    await expect(page.getByRole("button", { name: T("Bozze") })).toContainText("(3)");
  });
  await test.step("2. I dati: due plessi di secondaria, 27 docenti, 12 classi; un'avvertenza sulle ore", async () => {
    await page.getByRole("button", { name: T("Dati") }).click();
    await page.locator("[data-part='summary']").click();
    await expect(page.getByText(/2 (plessi|sites) · 27/)).toBeVisible();
    await expect(page.locator("[data-issues]")).toContainText(L("Davide Greco: 8 ore assegnate su 18 di servizio", "Davide Greco: 8 periods assigned of 18 of service"));
    await shot("demo-riepilogo");
  });
  await test.step("3. Plesso Torre: dal lunedì al sabato, e due pomeriggi per il tempo prolungato", async () => {
    await page.locator("[data-part='sites']").click();
    await expect(page.locator("[data-site='Plesso Torre']")).toContainText(L("Sabato", "Saturday"));
    await expect(page.locator("[data-site='Plesso Torre']")).toContainText("8:10–16:10");
    await page.locator("[data-part='classes']").click();
    await expect(page.locator("[data-class='1A · Plesso Torre']")).toContainText(T("{got} su {hours}", { got: 34, hours: 34 }));
    await expect(page.locator("[data-class='2A · Plesso Torre']")).toContainText(T("orario ridotto"));
  });
  await test.step("4. Il caso che non si può accontentare è tra gli avvisi, spiegato", async () => {
    await page.getByRole("button", { name: T("Orario definitivo"), exact: true }).click();
    await page.getByRole("tab", { name: T("Docenti") }).click();
    await page.getByLabel(T("Docente")).selectOption({ label: "Sara Lombardi" });
    await expect(page.locator("aside")).toContainText(L("Sara Lombardi:", "Sara Lombardi:"));
    const y = await app.call<{ final: { counts: { blocking: number } } }>("year", { id: await firstYear(app) });
    expect(y.final.counts.blocking).toBe(0);
  });
  await test.step("5. Un docente su due plessi: nell'orario si vede dove insegna, con gli orari di tutti e due", async () => {
    await page.getByLabel(T("Docente")).selectOption({ label: "Paola Gentile" });
    await expect(page.locator("[data-week]")).toContainText("Plesso Castello");
    await expect(page.locator("[data-week]")).toContainText("Plesso Torre");
    await shot("demo-docente");
  });
});
