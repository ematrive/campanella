import { existsSync } from "node:fs";
import { expect, T, test } from "./fixtures";

test("UC-001 Provare l'app con la scuola di esempio", async ({ page, app, shot }) => {
  await test.step("1. All'avvio, senza istituti, compare la schermata di benvenuto", async () => {
    await page.goto("/");
    await expect(page.getByText(T("Benvenuto in Campanella"))).toBeVisible();
    await shot("benvenuto");
  });
  const file = await test.step("2. «Prova con la scuola di esempio» chiede dove salvare il file", async () => {
    const f = await app.answerFile("esempio.campanella");
    await page.getByRole("button", { name: T("Prova con la scuola di esempio") }).click();
    return f;
  });
  await test.step("3. Si apre l'istituto di esempio sull'anno 2026/27, scheda Dati", async () => {
    await expect(page.locator("[data-school-name]")).toHaveText(T("Istituto comprensivo di esempio"));
    await expect(page.getByLabel(T("Anno scolastico"))).toHaveValue(/\d+/);
    await expect(page.getByLabel(T("Anno scolastico")).locator("option:checked")).toHaveText("2026/27");
    expect(existsSync(file)).toBe(true);
  });
  await test.step("4. I dati mostrano plessi, docenti, classi e regole", async () => {
    const school = await app.call<{ years: { id: number }[] }>("school");
    const y = await app.call<{ problem: { sites: unknown[]; teachers: unknown[]; classes: unknown[] }; hours: number; lessons: number; rules: unknown[] }>("year", { id: school.years[0].id });
    const summary = { sites: y.problem.sites.length, teachers: y.problem.teachers.length, classes: y.problem.classes.length, hours: y.hours, lessons: y.lessons, rules: y.rules.length };
    expect(summary.sites).toBe(3);
    await expect(page.getByText(T("{sites} plessi · {teachers} docenti · {classes} classi · {hours} ore settimanali in {lessons} lezioni · {rules} regole", summary))).toBeVisible();
    for (const site of ["Infanzia Girasole", "Primaria Collodi", "Secondaria Fermi"]) await expect(page.getByRole("cell", { name: new RegExp(`^${site}`) }).first()).toBeVisible();
    await expect(page.getByRole("cell", { name: "Prof. Religione", exact: true })).toBeVisible();
    await expect(page.locator("[data-rules] li").first()).toBeVisible();
    await expect(page.locator("[data-issues]")).toHaveCount(0);
    await shot("dati");
  });
  await test.step("5. Le regole sono scritte in parole, con il loro peso", async () => {
    await expect(page.locator("[data-rules]")).toContainText("Prof. Religione");
    await expect(page.locator("[data-rules]")).toContainText(T("Obbligatoria"));
    await expect(page.locator("[data-rules]")).toContainText(T("Importante"));
    await expect(page.locator("[data-rules]")).toContainText(T("Preferenza"));
  });
});
