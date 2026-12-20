import { readFileSync } from "node:fs";
import { expect, L, openDemo, T, test } from "./fixtures";

test("UC-014 Fare un backup e ripristinarlo", async ({ page, app, shot }) => {
  await openDemo(page, app);
  let backup = "";
  await test.step("1. Il pulsante Backup salva tutto l'istituto in un file .campanella-backup", async () => {
    backup = await app.answerFile("copia.campanella-backup");
    await page.getByTitle(T("Backup")).click();
    await expect(page.getByText(T("Backup salvato: {path}", { path: backup }))).toBeVisible();
    const b = JSON.parse(readFileSync(backup, "utf8"));
    expect(b.kind).toBe("campanella-backup");
    expect(b.years[0].drafts.length).toBe(3);
    expect(b.years[0].final).toBeTruthy();
  });
  await test.step("2. Dalla schermata iniziale, «Ripristina da un backup…» mostra cosa contiene", async () => {
    await page.getByTitle(T("Chiudi istituto")).click();
    await app.answerFile(backup);
    await page.getByRole("button", { name: T("Ripristina da un backup…") }).click();
    await expect(page.locator("[data-backup-info]")).toContainText(T("Istituto comprensivo di Valfiorita (demo)"));
    await expect(page.locator("[data-backup-info]")).toContainText(`2026/27: ${T("{n} bozze", { n: 3 })} · ${T("orario definitivo")}`);
    await shot("ripristino");
  });
  await test.step("3. «Ripristina» chiede dove salvare l'istituto e lo apre, con bozze e orario definitivo", async () => {
    await app.answerFile("ripristinato.campanella");
    await page.getByRole("button", { name: T("Ripristina"), exact: true }).click();
    await expect(page.getByText(T("Istituto ripristinato dal backup."))).toBeVisible();
    await expect(page.locator("[data-school-name]")).toHaveText(T("Istituto comprensivo di Valfiorita (demo)"));
    await page.getByRole("button", { name: T("Orario definitivo"), exact: true }).click();
    await expect(page.getByRole("heading", { name: T("Orario definitivo {name}", { name: "2026/27" }) })).toBeVisible();
    await expect(page.getByRole("button", { name: T("Bozze") })).toContainText("(3)");
  });
  await test.step("A1. Ripristinando sopra il file aperto, il file viene sostituito", async () => {
    await page.getByRole("button", { name: T("Dati") }).click();
    await page.locator("[data-part='teachers']").click();
    await page.locator("[data-teacher='Anna Bellandi']").getByTitle(T("Elimina docente")).click();
    await expect(page.locator("[data-teacher='Anna Bellandi']")).toHaveCount(0);
    await page.getByTitle(T("Chiudi istituto")).click();
    await app.answerFile(backup);
    await page.getByRole("button", { name: T("Ripristina da un backup…") }).click();
    await app.answerFile("ripristinato.campanella");
    await page.getByRole("button", { name: T("Ripristina"), exact: true }).click();
    await page.getByRole("button", { name: T("Dati") }).click();
    await page.locator("[data-part='teachers']").click();
    await expect(page.locator("[data-teacher='Anna Bellandi']")).toHaveCount(1);
  });
  await test.step("E1. Un file che non è un backup: l'app lo dice", async () => {
    await page.getByTitle(T("Chiudi istituto")).click();
    await app.answerFile("ripristinato.campanella");
    await page.getByRole("button", { name: T("Ripristina da un backup…") }).click();
    await expect(page.getByText(L("non è un backup di Campanella", "not a Campanella backup"))).toBeVisible();
    await expect(page.locator("[data-backup-info]")).toHaveCount(0);
  });
});
