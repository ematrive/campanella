import { expect, T, test, withFinal } from "./fixtures";

test("UC-007 Consultare l'orario per classe e per docente", async ({ page, app, shot }) => {
  await withFinal(page, app);
  await test.step("1. Per classe: si sceglie la classe dall'elenco", async () => {
    await page.getByRole("tab", { name: T("Classi") }).click();
    await page.getByLabel(T("Classe")).selectOption({ label: "2B" });
    const head = page.locator("[data-week] thead");
    for (const d of ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì"]) await expect(head).toContainText(T(d));
    await expect(head).not.toContainText(T("Sabato"));
    // Secondaria Fermi: 6 periods from 8:00, 30 hours a week, all in the timetable.
    await expect(page.locator("[data-week] tbody tr")).toHaveCount(6);
    await expect(page.locator("[data-week] tbody tr").first()).toContainText("8:00–9:00");
    await expect(page.getByRole("heading", { name: T("Avvisi per {name}", { name: "2B" }) })).toBeVisible();
    await shot("orario-classe");
  });
  await test.step("2. Classi con lo stesso nome in plessi diversi si distinguono dal plesso", async () => {
    const options = await page.getByLabel(T("Classe")).locator("option").allTextContents();
    expect(options).toContain("1A · Primaria Collodi");
    expect(options).toContain("1A · Secondaria Fermi");
  });
  await test.step("3. «Successivo» e «Precedente» scorrono le classi", async () => {
    const select = page.getByLabel(T("Classe"));
    const before = await select.inputValue();
    await page.getByTitle(T("Successivo")).click();
    await expect(select).not.toHaveValue(before);
    await page.getByTitle(T("Precedente")).click();
    await expect(select).toHaveValue(before);
  });
  await test.step("4. Per docente: chi lavora in più plessi vede in che plesso è ogni lezione", async () => {
    await page.getByRole("tab", { name: T("Docenti") }).click();
    await page.getByLabel(T("Docente")).selectOption({ label: "Prof. Religione" });
    const week = page.locator("[data-week]");
    await expect(week).toContainText("Primaria Collodi");
    await expect(week).toContainText("Secondaria Fermi");
    await expect(week).toContainText("Religione");
    await shot("orario-docente");
  });
  await test.step("5. L'ultima vista scelta resta al riavvio", async () => {
    await page.reload();
    await expect(page.getByLabel(T("Docente"))).toHaveValue("rel");
  });
});
