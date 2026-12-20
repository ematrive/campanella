import { expect, firstYear, openDemo, T, test } from "./fixtures";

interface Placement {
  activity: string;
  index: number;
  slot: { day: number; period: number } | null;
  pinned: boolean;
}
interface Y {
  final: { timetable: { placements: Placement[] }; counts: { score: number } };
}

test("UC-016 Modificare a mano l'orario definitivo", async ({ page, app, shot }) => {
  await openDemo(page, app);
  const year = await firstYear(app);
  const original = (await app.call<Y>("year", { id: year })).final.timetable.placements;
  const find = (list: Placement[], ref: string) => list.find((p) => `${p.activity}|${p.index}` === ref)!;
  let ref = "";
  await test.step("1. «Modifica a mano»: un clic su una lezione mostra dove può andare, a colori", async () => {
    await page.getByRole("tab", { name: T("Classi") }).click();
    await page.getByLabel(T("Classe")).selectOption({ label: "1A · Plesso Castello" });
    await page.getByRole("button", { name: T("Modifica a mano") }).click();
    await expect(page.locator("[data-edit-hint]")).toContainText(T("Clicca una lezione per spostarla. Le lezioni spostate a mano restano fisse (●) anche se rigeneri il resto."));
    // A lesson with somewhere better or as good to go (the first ones of the week may have none).
    const lessons = page.locator("[data-week] [data-lesson]");
    for (let i = 0; i < 12; i++) {
      const lesson = lessons.nth(i);
      ref = (await lesson.getAttribute("data-lesson"))!;
      await lesson.click();
      await expect(page.locator("[data-week] td[data-target]").first()).toBeVisible();
      if (await page.locator("[data-week] td[data-target='better'], [data-week] td[data-target='same']").count()) break;
      await page.keyboard.press("Escape");
    }
    await shot("modifica-a-mano");
  });
  await test.step("2. Un clic su una casella colorata sposta la lezione (scambiandola se serve) e la fissa", async () => {
    await page.locator("[data-week] td[data-target='better'], [data-week] td[data-target='same']").first().click();
    await expect(page.locator("[data-week] td[data-target]")).toHaveCount(0);
    await expect.poll(async () => find((await app.call<Y>("year", { id: year })).final.timetable.placements, ref).slot).not.toEqual(find(original, ref).slot);
    const now = find((await app.call<Y>("year", { id: year })).final.timetable.placements, ref);
    expect(now.pinned).toBe(true);
    await expect(page.locator(`[data-week] [data-lesson='${ref}'] .wk-pin`).first()).toBeVisible();
  });
  await test.step("3. «Annulla modifica» torna indietro", async () => {
    await page.getByRole("button", { name: T("Annulla modifica") }).click();
    await expect.poll(async () => find((await app.call<Y>("year", { id: year })).final.timetable.placements, ref).slot).toEqual(find(original, ref).slot);
    await expect(page.getByRole("button", { name: T("Annulla modifica") })).toBeDisabled();
  });
  await test.step("4. «Fissa» blocca una lezione dov'è; «Sblocca» la libera", async () => {
    await page.locator(`[data-week] [data-lesson='${ref}']`).first().click();
    await page.getByRole("button", { name: T("Fissa") }).click();
    await expect.poll(async () => find((await app.call<Y>("year", { id: year })).final.timetable.placements, ref).pinned).toBe(true);
    await expect(page.locator(`[data-week] [data-lesson='${ref}'] .wk-pin`).first()).toBeVisible();
    await page.locator(`[data-week] [data-lesson='${ref}']`).first().click();
    await page.getByRole("button", { name: T("Sblocca") }).click();
    await expect.poll(async () => find((await app.call<Y>("year", { id: year })).final.timetable.placements, ref).pinned).toBe(false);
    await expect(page.locator(`[data-week] [data-lesson='${ref}'] .wk-pin`)).toHaveCount(0);
  });
  await test.step("A1. Esc lascia la lezione dov'è", async () => {
    await page.locator(`[data-week] [data-lesson='${ref}']`).first().click();
    await expect(page.locator("[data-week] td[data-target]").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-week] td[data-target]")).toHaveCount(0);
  });
  await test.step("A2. «Fine modifiche» torna alla sola consultazione", async () => {
    await page.getByRole("button", { name: T("Fine modifiche") }).click();
    await expect(page.locator("[data-edit-hint]")).toHaveCount(0);
  });
});
