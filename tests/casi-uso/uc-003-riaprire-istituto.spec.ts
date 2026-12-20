import { copyFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, L, openSample, T, test } from "./fixtures";

test("UC-003 Riaprire un istituto", async ({ page, app, shot }) => {
  const file = path.join(app.dir, "esempio.cmpn");
  await openSample(page, app);
  await test.step("1. Chiuso l'istituto, compare tra gli «Aperti di recente»", async () => {
    await page.getByTitle(T("Chiudi istituto")).click();
    const recent = page.getByRole("list", { name: T("Aperti di recente") });
    await expect(recent).toContainText(T("Istituto comprensivo di esempio"));
    await expect(recent).toContainText(file);
    await shot("recenti");
  });
  await test.step("2. Un clic sull'elenco lo riapre", async () => {
    await page.getByRole("list", { name: T("Aperti di recente") }).getByRole("button", { name: new RegExp(T("Istituto comprensivo di esempio")) }).click();
    await expect(page.locator("[data-school-name]")).toHaveText(T("Istituto comprensivo di esempio"));
  });
  await test.step("3. Al riavvio dell'app si riapre l'ultimo istituto", async () => {
    await app.call("school_close");
    await page.reload();
    await expect(page.locator("[data-school-name]")).toHaveText(T("Istituto comprensivo di esempio"));
  });
  await test.step("4. «Apri istituto…» apre un file scelto dall'utente", async () => {
    await page.getByTitle(T("Chiudi istituto")).click();
    await app.answerFile(file);
    await page.getByRole("button", { name: T("Apri istituto…") }).click();
    await expect(page.locator("[data-school-name]")).toHaveText(T("Istituto comprensivo di esempio"));
  });
  await test.step("A2. Un file con l'estensione della versione 0.1 (.campanella) si apre lo stesso", async () => {
    await page.getByTitle(T("Chiudi istituto")).click();
    const old = path.join(app.dir, "vecchio.campanella");
    copyFileSync(file, old);
    await app.answerFile(old);
    await page.getByRole("button", { name: T("Apri istituto…") }).click();
    await expect(page.locator("[data-school-name]")).toHaveText(T("Istituto comprensivo di esempio"));
  });
  await test.step("E1. Un file che non è di Campanella viene rifiutato", async () => {
    await page.getByTitle(T("Chiudi istituto")).click();
    const other = path.join(app.dir, "appunti.cmpn");
    writeFileSync(other, "non sono un istituto");
    await app.answerFile(other);
    await page.getByRole("button", { name: T("Apri istituto…") }).click();
    await expect(page.getByText(L("non è un archivio di Campanella", "is not a Campanella file"))).toBeVisible();
    await expect(page.getByText(T("Benvenuto in Campanella"))).toBeVisible();
  });
  await test.step("A1. Un istituto si toglie dall'elenco dei recenti (il file resta)", async () => {
    const recent = page.getByRole("list", { name: T("Aperti di recente") });
    // Two files: the sample and the copy with the old extension.
    for (const left of [1, 0]) {
      await recent.locator("li").first().hover();
      await recent.getByTitle(T("Togli dall'elenco")).first().click();
      if (left) await expect(recent.locator("li")).toHaveCount(left);
    }
    await expect(page.getByRole("list", { name: T("Aperti di recente") })).toHaveCount(0);
  });
  await test.step("E3. Se l'interfaccia non parte, la finestra dice cosa è successo invece di restare vuota", async () => {
    // The interface (inline in index.html, see vite.config.ts) fails before React draws.
    await page.route("**/", async (r) => {
      const res = await r.fetch();
      await r.fulfill({ response: res, body: (await res.text()).replace('<script type="module">', '<script type="module">throw new Error("avvio interrotto per prova");') });
    });
    page.removeAllListeners("pageerror");
    await page.reload();
    const box = page.locator("[data-startup-error]");
    await expect(box).toContainText("Campanella non è riuscita ad avviarsi / Campanella could not start");
    await expect(box.locator("textarea")).toHaveValue(/avvio interrotto per prova/);
    await page.unroute("**/");
  });
});
