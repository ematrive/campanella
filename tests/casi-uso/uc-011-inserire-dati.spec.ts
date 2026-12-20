import { expect, L, T, test } from "./fixtures";

test("UC-011 Inserire i dati: plessi, docenti, classi, materie", async ({ page, app, shot }) => {
  await test.step("Precondizione: un istituto con un anno scolastico vuoto", async () => {
    await app.call("school_new", { path: `${app.dir}/nuovo.campanella`, name: "IC Prova" });
    await app.call("year_new", { name: "2026/27" });
    await page.goto("/");
    await expect(page.getByText(T("Questo anno scolastico è ancora vuoto."))).toBeVisible();
  });
  await test.step("1. Il riepilogo dice da dove cominciare", async () => {
    await expect(page.locator("[data-first-steps]")).toContainText(T("I plessi, con l'orario delle campanelle."));
  });
  await test.step("2. Nuovo plesso: nome, paese e le ore, compilate in un colpo", async () => {
    await page.locator("[data-part='sites']").click();
    await page.getByRole("button", { name: T("Nuovo plesso") }).click();
    await page.getByLabel(T("Nome"), { exact: true }).fill("Plesso Centrale");
    await page.getByLabel(T("Paese")).fill("Borgo");
    await page.getByLabel(T("Prima ora alle")).fill("08:00");
    await page.getByLabel(T("Ore al giorno")).fill("5");
    await page.getByRole("button", { name: T("Compila"), exact: true }).click();
    await expect(page.locator("[data-bells] tbody tr")).toHaveCount(5);
    await expect(page.getByLabel(T("Fine ora {n}", { n: 5 }))).toHaveValue("13:00");
    await shot("dati-plesso");
    await page.getByRole("button", { name: T("Salva") }).click();
    await expect(page.locator("[data-site='Plesso Centrale']")).toContainText("8:00–13:00");
  });
  await test.step("3. I docenti si incollano da un elenco, con le ore di servizio", async () => {
    await page.locator("[data-part='teachers']").click();
    await page.getByRole("button", { name: T("Incolla elenco") }).click();
    await page.getByLabel(T("Elenco dei docenti")).fill("Anna Rossi; 10\nBruno Verdi\t15\n\nCarla Neri");
    await page.getByRole("button", { name: T("Aggiungi {n} docenti", { n: 3 }) }).click();
    await expect(page.locator("[data-teacher]")).toHaveCount(3);
    await expect(page.locator("[data-teacher='Anna Rossi']")).toContainText(T("{got} su {hours}", { got: 0, hours: 10 }));
  });
  await test.step("4. Nuova classe nel plesso: le ore da riempire sono quelle del plesso", async () => {
    await page.locator("[data-part='classes']").click();
    await page.getByRole("button", { name: T("Nuova classe") }).click();
    await page.getByLabel(T("Nome"), { exact: true }).fill("1A");
    await page.getByRole("button", { name: T("Salva") }).click();
    await expect(page.locator("[data-class='1A']")).toContainText(T("{got} su {hours}", { got: 0, hours: 25 }));
  });
  await test.step("5. Le materie della classe: docente e lezioni («2+2+1…»)", async () => {
    await page.locator("[data-class='1A']").getByRole("button", { name: T("Aggiungi le materie") }).click();
    for (const [subject, lessons, teacher] of [
      ["Italiano", "2+2+2+2+2", "Anna Rossi"],
      ["Matematica", "3+3+3+3+3", "Bruno Verdi"],
    ]) {
      await page.getByRole("button", { name: T("Nuova materia") }).click();
      await page.getByLabel(T("Materia"), { exact: true }).fill(subject);
      await page.getByLabel(T("Lezioni (ore di ciascuna)")).fill(lessons);
      await page.getByLabel(T("Docenti")).selectOption({ label: teacher });
      if (subject === "Italiano") await shot("dati-materia");
      await page.getByRole("button", { name: T("Salva") }).click();
    }
    await expect(page.locator("[data-activity]")).toHaveCount(2);
    await expect(page.locator("[data-class-hours]")).toHaveText(T("{name}: {got} ore di lezione su {hours} ore di scuola", { name: "1A", got: 25, hours: 25 }));
    await shot("dati-materie");
  });
  await test.step("6. Il riepilogo segnala quello che non torna (Carla Neri senza ore non conta)", async () => {
    await page.locator("[data-part='summary']").click();
    await expect(page.locator("[data-issues]")).toHaveCount(0);
    await expect(page.getByText(/1 (plessi|sites) · 3/)).toBeVisible();
  });
  await test.step("7. Con i dati a posto si generano le bozze", async () => {
    await page.getByRole("button", { name: T("Bozze") }).click();
    await page.getByLabel(T("Quante bozze")).selectOption("1");
    await page.getByLabel(T("Tempo per bozza")).selectOption("10");
    await page.getByRole("button", { name: T("Genera bozze") }).click();
    await expect(page.locator("[data-draft='1']")).toBeVisible({ timeout: 60_000 });
    const school = await app.call<{ years: { id: number }[] }>("school");
    const [d] = await app.call<{ counts: { blocking: number } }[]>("drafts", { year: school.years[0].id });
    expect(d.counts.blocking).toBe(0);
  });
  await test.step("A1. Una nuova classe può partire dalle materie di un'altra; le ore assegnate salgono", async () => {
    await page.getByRole("button", { name: T("Dati") }).click();
    await page.locator("[data-part='classes']").click();
    await page.getByRole("button", { name: T("Nuova classe") }).click();
    await page.getByLabel(T("Nome"), { exact: true }).fill("1B");
    await page.getByLabel(T("Materie e docenti")).selectOption({ label: T("Copia da {name}", { name: "1A" }) });
    await page.getByRole("button", { name: T("Salva") }).click();
    await expect(page.locator("[data-class='1B']")).toContainText(T("{got} su {hours}", { got: 25, hours: 25 }));
    await page.locator("[data-part='teachers']").click();
    await expect(page.locator("[data-teacher='Anna Rossi']")).toContainText(T("{got} su {hours}", { got: 20, hours: 10 }));
    await page.locator("[data-part='summary']").click();
    await expect(page.locator("[data-issues]")).toContainText(L("Anna Rossi: 20 ore assegnate su 10 di servizio", "Anna Rossi: 20 periods assigned of 10 of service"));
  });
  await test.step("A2. Eliminare una classe (con conferma) toglie anche le sue materie", async () => {
    await page.locator("[data-part='classes']").click();
    await page.locator("[data-class='1B']").getByTitle(T("Elimina classe")).click();
    await expect(page.locator("[data-class]")).toHaveCount(1);
    const y = await app.call<{ problem: { activities: unknown[] } }>("year", { id: (await app.call<{ years: { id: number }[] }>("school")).years[0].id });
    expect(y.problem.activities.length).toBe(2);
  });
  await test.step("A3. Spazi condivisi: una palestra; con un solo plesso niente spostamenti", async () => {
    await page.locator("[data-part='spaces']").click();
    await page.getByLabel(T("Nuovo spazio")).fill("Palestra");
    await page.getByLabel(T("Nuovo spazio")).press("Enter");
    await expect(page.locator("[data-resources] li")).toHaveCount(1);
    await expect(page.getByText(T("Con un solo plesso non ci sono spostamenti."))).toBeVisible();
    const y = await app.call<{ problem: { resources: { name: string }[] } }>("year", { id: (await app.call<{ years: { id: number }[] }>("school")).years[0].id });
    expect(y.problem.resources.map((r) => r.name)).toEqual(["Palestra"]);
  });
  await test.step("E1. Lezioni scritte male: l'app lo dice e non salva", async () => {
    await page.locator("[data-part='subjects']").click();
    await page.getByRole("button", { name: T("Nuova materia") }).click();
    await page.getByLabel(T("Materia"), { exact: true }).fill("Arte");
    await page.getByLabel(T("Lezioni (ore di ciascuna)")).fill("2+x");
    await page.getByRole("button", { name: T("Salva") }).click();
    await expect(page.getByText(T("Le lezioni si scrivono come 2+1+1: un numero di ore per ogni lezione, da 1 a 6."))).toBeVisible();
    await page.getByRole("button", { name: T("Annulla") }).click();
    await expect(page.locator("[data-activity]")).toHaveCount(2);
  });
  await test.step("E2. Due ore dello stesso giorno che si sovrappongono non si salvano", async () => {
    await page.locator("[data-part='sites']").click();
    await page.locator("[data-site='Plesso Centrale']").getByTitle(T("Modifica")).click();
    await page.getByLabel(T("Inizio ora {n}", { n: 2 })).fill("08:30");
    await page.getByRole("button", { name: T("Salva") }).click();
    await expect(page.getByText(T("Due ore dello stesso giorno si sovrappongono."))).toBeVisible();
  });
});
