import { expect, firstYear, L, openDemo, T, test } from "./fixtures";

test("UC-021 Risolvere gli avvisi: rimedi verificati e spiegazione", async ({ page, app, shot }) => {
  test.setTimeout(300_000);
  await openDemo(page, app);
  const year = await firstYear(app);
  // A new mandatory rule the final timetable does not keep: a teacher off on a day they teach.
  type Y = { problem: { constraints: unknown[]; activities: { id: string; teachers: string[] }[] } & Record<string, unknown>; final: { timetable: { placements: { activity: string; slot: { day: number } | null }[] } } };
  const y = await app.call<Y>("year", { id: year });
  const pl = y.final.timetable.placements.find((p) => p.slot && y.problem.activities.find((a) => a.id === p.activity)!.teachers.length === 1)!;
  const teacher = y.problem.activities.find((a) => a.id === pl.activity)!.teachers[0];
  await app.call("year_save", { id: year, problem: { ...y.problem, constraints: [...y.problem.constraints, { id: "nuova", weight: "hard", rule: { type: "unavailable", teacher, day: pl.slot!.day, from: null, to: null }, note: "" }] } });
  await app.call("ai_key_set", { key: "chiave-di-prova" });
  await page.reload();

  await test.step("1. Con avvisi bloccanti o gravi, «Risolvi gli avvisi» nell'orario definitivo", async () => {
    await page.getByRole("button", { name: T("Orario definitivo"), exact: true }).click();
    await page.getByRole("button", { name: T("Risolvi gli avvisi") }).click();
    await expect(page.getByRole("dialog").getByRole("heading", { name: T("Rimedi verificati") })).toBeVisible();
  });
  await test.step("2. «Cerca rimedi»: Campanella alleggerisce una regola alla volta e ricalcola; mostra solo i cambi che migliorano", async () => {
    await page.getByRole("button", { name: T("Cerca rimedi") }).click();
    const first = page.locator("[data-remedy]").first();
    await expect(first).toBeVisible({ timeout: 200_000 });
    await expect(first).toContainText(new RegExp(`${T("bloccanti")}: \\d+ → 0`));
    await shot("rimedi");
  });
  await test.step("3. «Spiega gli avvisi»: l'AI spiega a parole, i nomi partono come codici e tornano nomi", async () => {
    await page.getByRole("button", { name: T("Spiega gli avvisi") }).click();
    const summary = page.locator("[data-summary]");
    await expect(summary).toBeVisible();
    await expect(summary).not.toContainText(/\bD\d+\b/);
    const body = JSON.stringify(app.aiRequests().at(-1)!.body);
    expect(body).not.toContain("Lombardi");
    expect(body).toContain(L("Scrivi la risposta in italiano", "Write the answer in English"));
    await expect(page.locator("[data-sent]")).toContainText(/\bD\d+\b/);
    await summary.scrollIntoViewIfNeeded();
    await shot("spiegazione-avvisi");
  });
  await test.step("4. «Applica»: la regola diventa più leggera e l'orario trovato è una nuova bozza", async () => {
    await page.locator("[data-remedy]").first().getByRole("button", { name: T("Applica") }).click();
    await expect(page.getByText(T("Regola cambiata e nuova bozza creata: la trovi in Bozze."))).toBeVisible();
    await expect(page.locator("button.tab", { hasText: T("Bozze") })).toContainText("(4)");
    const drafts = await app.call<{ counts: { blocking: number } }[]>("drafts", { year });
    expect(drafts.length).toBe(4);
  });
});
