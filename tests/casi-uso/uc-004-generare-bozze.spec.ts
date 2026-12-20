import { expect, generate, openSample, T, test } from "./fixtures";

interface Row {
  id: number;
  counts: { score: number };
}

test("UC-004 Generare le bozze dell'orario", async ({ page, app, shot }) => {
  await openSample(page, app);
  await test.step("1. Nella scheda Bozze si sceglie quante bozze e quanto tempo per ciascuna", async () => {
    await page.getByRole("button", { name: T("Bozze") }).click();
    await expect(page.getByText(T("Nessuna bozza per ora."))).toBeVisible();
    await page.getByLabel(T("Quante bozze")).selectOption("2");
    await page.getByLabel(T("Tempo per bozza")).selectOption("10");
  });
  await test.step("2. «Genera bozze» mostra l'avanzamento e il pulsante «Ferma»", async () => {
    await page.getByRole("button", { name: T("Genera bozze") }).click();
    await expect(page.locator("[data-progress]")).toContainText(T("Bozza {n} di {count}…", { n: 1, count: 2 }));
    await expect(page.getByRole("button", { name: T("Ferma") })).toBeVisible();
    await shot("generazione");
  });
  await test.step("3. Alla fine le bozze sono elencate dalla migliore, con i loro avvisi", async () => {
    await expect(page.locator("[data-progress]")).toBeHidden({ timeout: 90_000 });
    await expect(page.getByText(T("{n} bozze pronte.", { n: 2 }))).toBeVisible();
    await expect(page.locator("[data-draft]")).toHaveCount(2);
    const school = await app.call<{ years: { id: number }[] }>("school");
    const rows = await app.call<Row[]>("drafts", { year: school.years[0].id });
    expect(rows.length).toBe(2);
    expect(rows[0].counts.score).toBeLessThanOrEqual(rows[1].counts.score);
    await expect(page.locator("[data-draft='1']")).toContainText(T("punteggio {score}", { score: rows[0].counts.score }));
    await expect(page.locator("[data-draft='1'] [data-counts]")).toBeVisible();
  });
  await test.step("4. La bozza scelta mostra il suo orario, classe per classe", async () => {
    await expect(page.locator("[data-draft='1']")).toHaveAttribute("aria-current", "true");
    await expect(page.locator("[data-week]")).toBeVisible();
    await expect(page.locator("[data-week] thead")).toContainText(T("Lunedì"));
    await shot("bozze");
  });
  await test.step("5. «Tutti gli avvisi» elenca gli avvisi della bozza, dal più grave", async () => {
    await page.getByRole("button", { name: new RegExp(T("Tutti gli avvisi ({n})", { n: 0 }).replace(/\(0\)/, "")) }).click();
    const sev = await page.locator("[data-warnings] li").evaluateAll((els) => els.map((e) => e.getAttribute("data-severity")));
    const rank = (s: string | null) => (s === "blocking" ? 3 : s === "serious" ? 2 : 1);
    for (let i = 1; i < sev.length; i++) expect(rank(sev[i - 1])).toBeGreaterThanOrEqual(rank(sev[i]));
  });
  await test.step("6. Una nuova generazione aggiunge bozze a quelle che ci sono", async () => {
    await generate(page, 1);
    await expect(page.locator("[data-draft]")).toHaveCount(3);
  });
  await test.step("A1. Una bozza si può eliminare (con conferma)", async () => {
    await page.locator("[data-draft='3']").click();
    await page.getByTitle(T("Elimina bozza")).click();
    await expect(page.locator("[data-draft]")).toHaveCount(2);
  });
});
