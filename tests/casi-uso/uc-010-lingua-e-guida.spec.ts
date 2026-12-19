import { expect, lang, T, test } from "./fixtures";

test("UC-010 Leggere la guida e cambiare lingua", async ({ page, shot }) => {
  await page.goto("/");
  await test.step("1. La guida si apre dalla schermata di benvenuto, con i capitoli a sinistra", async () => {
    await page.getByRole("button", { name: T("Leggi la guida") }).click();
    const nav = page.locator("nav").filter({ hasText: T("Guida") });
    await expect(nav.getByRole("button")).not.toHaveCount(0);
    await expect(page.locator(".prose h1")).toBeVisible();
    await shot("guida");
  });
  await test.step("2. La ricerca filtra i capitoli; «Avanti» passa al capitolo dopo", async () => {
    const first = await page.locator(".prose h1").textContent();
    await page.getByPlaceholder(T("Cerca nella guida")).fill(lang === "en" ? "draft" : "bozz");
    await expect(page.locator("nav li button").first()).toBeVisible();
    await page.getByPlaceholder(T("Cerca nella guida")).fill("zzzqqq");
    await expect(page.getByText(T("Niente trovato."))).toBeVisible();
    await page.getByPlaceholder(T("Cerca nella guida")).fill("");
    await page.locator(".prose").locator("..").getByRole("button", { name: /→$/ }).click();
    await expect(page.locator(".prose h1")).not.toHaveText(first!);
    await page.keyboard.press("Escape");
    await expect(page.locator(".prose")).toHaveCount(0);
  });
  await test.step("3. In Impostazioni si cambia lingua: l'interfaccia cambia subito", async () => {
    await page.getByTitle(T("Impostazioni")).click();
    await page.getByLabel(T("Lingua")).selectOption(lang === "en" ? "it" : "en");
    await expect(page.getByText(lang === "en" ? "Benvenuto in Campanella" : "Welcome to Campanella")).toBeVisible();
    await page.getByTitle(lang === "en" ? "Impostazioni" : "Settings").click();
    await page.getByLabel(lang === "en" ? "Lingua" : "Language").selectOption(lang);
    await expect(page.getByText(T("Benvenuto in Campanella"))).toBeVisible();
  });
});
