import { expect, T, test, withFinal } from "./fixtures";

const pages = (html: string) => (html.match(/<section class="page">/g) ?? []).length;

test("UC-008 Stampare l'orario di una classe, di tutte le classi, di tutti i docenti", async ({ page, app }) => {
  await withFinal(page, app);
  const school = await app.call<{ years: { id: number }[] }>("school");
  const year = await app.call<{ problem: { classes: unknown[]; teachers: unknown[] } }>("year", { id: school.years[0].id });

  await test.step("1. «Stampa» prepara la pagina della classe mostrata, con istituto, anno e stato", async () => {
    await page.getByRole("tab", { name: T("Classi") }).click();
    await page.getByLabel(T("Classe")).selectOption({ label: "3B" });
    await page.getByRole("button", { name: T("Stampa"), exact: true }).click();
    await expect(page.getByText(T("Pagina di stampa aperta nel browser: da lì stampa o salva come PDF."))).toBeVisible();
    const { path, html } = await app.printed();
    expect(path).toMatch(/\.html$/);
    expect(pages(html)).toBe(1);
    expect(html).toContain("<h1>3B</h1>");
    expect(html).toContain(T("Istituto comprensivo di esempio"));
    expect(html).toContain(T("Anno scolastico {year}", { year: "2026/27" }));
    expect(html).toContain(T("Orario definitivo"));
    expect(html).toContain(T("Lunedì"));
    expect(html).toContain("size: A4 landscape");
    expect(html).toContain("window.print()");
  });
  await test.step("2. «Stampa tutte le classi»: una pagina per classe", async () => {
    await page.getByRole("button", { name: T("Stampa tutte le classi") }).click();
    await expect.poll(async () => pages((await app.printed()).html)).toBe(year.problem.classes.length);
  });
  await test.step("3. «Stampa tutti i docenti»: una pagina per docente, con il plesso di ogni lezione", async () => {
    await page.getByRole("tab", { name: T("Docenti") }).click();
    await page.getByRole("button", { name: T("Stampa tutti i docenti") }).click();
    await expect.poll(async () => pages((await app.printed()).html)).toBe(year.problem.teachers.length);
    const { html } = await app.printed();
    expect(html).toContain("<h1>Prof. Religione</h1>");
    expect(html).toContain("wk-site");
  });
});
