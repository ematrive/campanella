import { expect, L, openDemo, T, test } from "./fixtures";

test("UC-017 Sostituire un docente durante l'anno, con lo storico delle versioni", async ({ page, app, shot }) => {
  await openDemo(page, app);
  await test.step("1. In Docenti, «Sostituisci»: chi arriva e da quando", async () => {
    await page.getByRole("button", { name: T("Dati") }).click();
    await page.locator("[data-part='teachers']").click();
    await page.locator("[data-teacher='Sara Lombardi']").getByTitle(T("Sostituisci")).click();
    await page.getByLabel(T("Chi sostituisce"), { exact: true }).fill("Giorgia Fabbri");
    await page.getByLabel(T("Dal giorno")).fill("2027-01-11");
    await page.getByLabel(T("Tieni le sue regole ({n}) per chi sostituisce", { n: 2 })).check();
    await shot("sostituzione");
    await page.getByRole("dialog").getByRole("button", { name: T("Sostituisci"), exact: true }).click();
    await expect(page.getByText(T("{new} sostituisce {old}: stesse lezioni, stesso orario.", { new: "Giorgia Fabbri", old: "Sara Lombardi" }))).toBeVisible();
  });
  await test.step("2. Al suo posto c'è la supplente, con le stesse ore e una nota", async () => {
    await expect(page.locator("[data-teacher='Sara Lombardi']")).toHaveCount(0);
    await expect(page.locator("[data-teacher='Giorgia Fabbri']")).toContainText(L("Sostituisce Sara Lombardi dal 11/01/2027", "Sostituisce Sara Lombardi dal 11/01/2027"));
    await expect(page.locator("[data-teacher='Giorgia Fabbri']")).toContainText(T("{got} su {hours}", { got: 18, hours: 18 }));
  });
  await test.step("3. Nell'orario definitivo ha le lezioni di prima", async () => {
    await page.getByRole("button", { name: T("Orario definitivo"), exact: true }).click();
    await page.getByRole("tab", { name: T("Docenti") }).click();
    await page.getByLabel(T("Docente")).selectOption({ label: "Giorgia Fabbri" });
    await expect(page.locator("[data-week]")).toContainText("Inglese");
  });
  await test.step("4. Lo storico ha la versione di prima della sostituzione, che si può guardare e stampare", async () => {
    await page.getByRole("button", { name: T("Storico") }).click();
    await expect(page.locator("[data-version]")).toHaveCount(1);
    await expect(page.locator("[data-version]")).toContainText("Prima della sostituzione di Sara Lombardi con Giorgia Fabbri (dal 11/01/2027)");
    await shot("storico");
    await page.getByRole("button", { name: T("Vedi") }).click();
    await expect(page.locator("[data-version-view]")).toBeVisible();
    await page.getByLabel(T("Docente")).selectOption({ label: "Sara Lombardi" });
    await expect(page.locator("[data-week]")).toContainText("Inglese");
    await page.getByRole("button", { name: T("Torna all'orario attuale") }).click();
  });
  await test.step("A1. «Salva versione» conserva l'orario di adesso con una nota", async () => {
    await page.getByRole("button", { name: T("Salva versione") }).click();
    await page.getByLabel(T("Nota")).fill("Orario di gennaio");
    await page.getByRole("button", { name: T("Salva"), exact: true }).click();
    await expect(page.getByText(T("Versione salvata nello storico."))).toBeVisible();
    await page.getByRole("button", { name: T("Storico") }).click();
    await expect(page.locator("[data-version]")).toHaveCount(2);
    await page.keyboard.press("Escape");
  });
  await test.step("A2. Si torna a una versione (con conferma): tornano anche i dati di allora", async () => {
    await page.getByRole("button", { name: T("Storico") }).click();
    await page.locator("[data-version]").filter({ hasText: "Prima della sostituzione" }).getByTitle(T("Ripristina")).click();
    await expect(page.getByText(T("Versione ripristinata."))).toBeVisible();
    await page.getByRole("button", { name: T("Dati") }).click();
    await page.locator("[data-part='teachers']").click();
    await expect(page.locator("[data-teacher='Sara Lombardi']")).toHaveCount(1);
    await expect(page.locator("[data-teacher='Giorgia Fabbri']")).toHaveCount(0);
  });
});
