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
  // A teacher with lessons in two plessi in this timetable: Prof. Religione, unless the draft
  // left their lessons out (Pumpkin on a busy computer may not place every lesson).
  type Y = { problem: { sites: { id: string; name: string }[]; classes: { id: string; site: string }[]; teachers: { id: string; name: string }[]; activities: { id: string; subject: string; classes: string[]; teachers: string[] }[] }; final: { timetable: { placements: { activity: string; slot: unknown }[] } } };
  const year = (await app.call<{ years: { id: number }[] }>("school")).years[0].id;
  let y = await app.call<Y>("year", { id: year });
  const sitesOf = (teacher: string) => {
    const out = new Map<string, string>();
    for (const pl of y.final.timetable.placements) {
      const a = y.problem.activities.find((x) => x.id === pl.activity)!;
      if (!pl.slot || !a.teachers.includes(teacher)) continue;
      const site = y.problem.classes.find((c) => c.id === a.classes[0])!.site;
      out.set(site, a.subject);
    }
    return out;
  };
  const pick = () => [...y.problem.teachers].sort((a, b) => (a.id === "rel" ? -1 : b.id === "rel" ? 1 : 0)).find((x) => sitesOf(x.id).size >= 2);
  let who = pick();
  // Pumpkin in 10 seconds may leave out every lesson of the teachers in two plessi: another
  // draft (a different seed), up to three times.
  for (let i = 0; !who && i < 3; i++) {
    await app.call("generate_start", { year, count: 1, seconds: 10 });
    await expect.poll(async () => (await app.call<{ running: boolean }>("generate_status")).running, { timeout: 60_000 }).toBe(false);
    const drafts = await app.call<{ id: number }[]>("drafts", { year });
    await app.call("draft_choose", { id: drafts.at(-1)!.id });
    y = await app.call<Y>("year", { id: year });
    who = pick();
  }
  if (who) await page.reload();
  await test.step("4. Per docente: chi lavora in più plessi vede in che plesso è ogni lezione", async () => {
    expect(who, "nessun docente in orario in due plessi").toBeTruthy();
    if (!who) return;
    await page.getByRole("tab", { name: T("Docenti") }).click();
    await page.getByLabel(T("Docente")).selectOption({ label: who.name });
    const week = page.locator("[data-week]");
    for (const [site, subject] of sitesOf(who.id)) {
      await expect(week).toContainText(y.problem.sites.find((s) => s.id === site)!.name);
      await expect(week).toContainText(subject);
    }
    await shot("orario-docente");
  });
  await test.step("5. L'ultima vista scelta resta al riavvio", async () => {
    await page.reload();
    await expect(page.getByLabel(T("Docente"))).toHaveValue(who!.id);
  });
});
