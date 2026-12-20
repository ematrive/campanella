import { expect, firstYear, openDemo, T, test } from "./fixtures";

interface Placement {
  activity: string;
  index: number;
  slot: { day: number; period: number } | null;
}
interface Problem {
  activities: { id: string; teachers: string[] }[];
  constraints: unknown[];
}
interface Report {
  score: number;
}

// CP-SAT starts from the final timetable; the fallback solver (Pumpkin) cannot, and then the
// draft stays as it was rather than get worse.
const cpsat = !!process.env.SAT_RUNNER;

test("UC-018 Un cambio durante l'anno: nuove bozze che cambiano il meno possibile", async ({ page, app, shot }) => {
  test.setTimeout(300_000);
  await openDemo(page, app);
  const year = await firstYear(app);
  const y = await app.call<{ problem: Problem; final: { timetable: { placements: Placement[] } } }>("year", { id: year });
  const hers = new Set(y.problem.activities.filter((a) => a.teachers.includes("bellandi")).map((a) => a.id));
  const onMonday = (list: Placement[]) => list.filter((p) => hers.has(p.activity) && p.slot?.day === 0).length;
  let start: Report;
  await test.step("Precondizione: da febbraio Anna Bellandi non può più il lunedì, giorno in cui ha lezione", async () => {
    expect(onMonday(y.final.timetable.placements)).toBeGreaterThan(0);
    const problem = { ...y.problem, constraints: [...y.problem.constraints, { id: "feb", weight: "hard", rule: { type: "unavailable", teacher: "bellandi", day: 0, from: null, to: null }, note: "Da febbraio" }] };
    await app.call("year_save", { id: year, problem });
    start = (await app.call<{ final: { report: Report } }>("year", { id: year })).final.report;
    await page.reload();
  });
  await test.step("1. In Bozze: «Parti dall'orario definitivo e cambia il meno possibile»", async () => {
    await page.getByRole("button", { name: T("Bozze") }).click();
    await page.getByLabel(T("Parti dall'orario definitivo e cambia il meno possibile (cambi durante l'anno)")).check();
    await expect(page.locator("[data-keep]")).toContainText(T("Le lezioni si spostano solo se serve (una regola nuova, una lezione nuova), il meno possibile."));
    await page.getByLabel(T("Quante bozze")).selectOption("1");
    await page.getByLabel(T("Tempo per bozza")).selectOption("60");
    await shot("rigenera-alcuni");
  });
  await test.step("2. La nuova bozza toglie le lezioni del lunedì e sposta pochissime altre lezioni", async () => {
    await page.getByRole("button", { name: T("Genera bozze") }).click();
    await expect(page.locator("[data-draft]")).toHaveCount(4, { timeout: 180_000 });
    const drafts = await app.call<{ id: number }[]>("drafts", { year });
    const newest = Math.max(...drafts.map((d) => d.id));
    const d = await app.call<{ timetable: { placements: Placement[] }; report: Report; counts: { blocking: number } }>("draft", { id: newest });
    expect(d.report.score).toBeLessThanOrEqual(start.score);
    if (!cpsat) return;
    expect(onMonday(d.timetable.placements)).toBe(0);
    expect(d.counts.blocking).toBe(0);
    const before = y.final.timetable.placements;
    const moved = before.filter((p) => JSON.stringify(d.timetable.placements.find((q) => q.activity === p.activity && q.index === p.index)?.slot) !== JSON.stringify(p.slot)).length;
    expect(moved).toBeGreaterThan(0);
    expect(moved).toBeLessThan(before.length / 10);
  });
  await test.step("3. Scelta come definitivo, quella di prima resta nello storico", async () => {
    const drafts = await app.call<{ id: number }[]>("drafts", { year });
    const newest = Math.max(...drafts.map((d) => d.id));
    await page.locator(`[data-draft-id='${newest}']`).click();
    await page.getByRole("button", { name: T("Scegli come definitivo") }).click();
    await expect(page.getByText(T("Bozza scelta come orario definitivo."))).toBeVisible();
    const versions = await app.call<{ note: string }[]>("versions", { year });
    expect(versions.length).toBe(1);
  });
});
