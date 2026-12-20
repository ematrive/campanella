// What every use-case test shares:
// - `backend`: campanella-e2e (the app's real backend over HTTP), one per worker, with a fake
//   OpenRouter (`ai`) that answers the rules written in plain words;
// - `page`: the interface with Tauri's `invoke` sent to that backend; file dialogs answered by
//   the test (`app.answerFile`), confirmations answered yes unless `app.answerNo()`;
// - `app`: helpers, `T()` for the interface's text in the language of the run (LANG_UI=en);
// - `shot(name)`: with MANUAL=1, the screenshots of the user guide (docs/manuale/img or
//   docs/manual/img).
import { test as base, expect, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer, type Server } from "node:http";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const lang: "it" | "en" = process.env.LANG_UI === "en" ? "en" : "it";
const manual = process.env.MANUAL === "1";

const dict: Record<string, string> = Object.assign(
  {},
  ...readdirSync(path.join(root, "src/i18n/en"))
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(path.join(root, "src/i18n/en", f), "utf8"))),
);

/** The interface's text for the Italian key, in the language of the run; an unknown key fails. */
export function T(it: string, vars?: Record<string, string | number>): string {
  if (!(it in dict)) throw new Error(`T: «${it}» non è nel dizionario`);
  const s = lang === "en" ? dict[it] : it.split("|")[0];
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}
/** Text that is not in the dictionary (data, messages from the backend). */
export const L = (it: string, en: string) => (lang === "en" ? en : it);

async function waitForBackend(port: number, proc: ChildProcess) {
  for (let i = 0; i < 100; i++) {
    if (proc.exitCode !== null) throw new Error(`campanella-e2e è uscito (${proc.exitCode})`);
    try {
      const r = await fetch(`http://127.0.0.1:${port}/call`, { method: "POST", body: JSON.stringify({ cmd: "info" }) });
      if (r.ok) return;
    } catch {
      /* not yet */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("campanella-e2e non risponde");
}

/** What the fake OpenRouter received: the key and the request. */
export interface AiRequest {
  auth: string;
  body: { model: string; agent?: string; messages: { role: string; content: string }[]; response_format?: { json_schema?: { name: string } } };
}

/** The fake OpenRouter: with the key «chiave-di-prova», a request about Monday becomes «not
 *  before 10:00 on Monday» (mandatory), and what follows «e» / «and» is not in the catalogue. */
function fakeOpenRouter(port: number, requests: AiRequest[]): Promise<Server> {
  const server = createServer((req, res) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => {
      const body = JSON.parse(data || "{}");
      const auth = String(req.headers.authorization ?? "");
      requests.push({ auth, body });
      res.setHeader("Content-Type", "application/json");
      if (auth !== "Bearer chiave-di-prova") {
        res.statusCode = 401;
        return res.end(JSON.stringify({ error: { message: "No auth credentials found" } }));
      }
      const text: string = body.messages?.[1]?.content ?? "";
      const answer = (content: unknown) => res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }));
      const kind: string = body.response_format?.json_schema?.name ?? "";
      // Many teachers: one line each, "D7: …" (Friday → a free Friday, else not before 10 on
      // Monday); a line without a code is not assigned.
      if (kind === "richieste") {
        const asked = text.split("Richieste:\n")[1] ?? "";
        const requests: unknown[] = [];
        const unassigned: string[] = [];
        for (const line of asked.split("\n").filter((l) => l.trim())) {
          const m = line.match(/^(D\d+)\s*:\s*(.*)$/);
          if (!m) {
            unassigned.push(line.trim());
            continue;
          }
          const rule = /venerdì|friday/i.test(m[2]) ? { type: "free_days", weight: "high", count: 1, days: [4] } : { type: "unavailable", weight: "hard", day: 0, from: null, to: "10:00" };
          requests.push({ teacher: m[1], quote: m[2].trim(), rules: [rule], unsupported: /palestra|gym/i.test(m[2]) ? (/gym/i.test(m[2]) ? "the gym is not a rule of the catalogue" : "la palestra non è una regola del catalogo") : "" });
        }
        return answer({ requests, unassigned });
      }
      // The explanation: echoes the first code it finds, to check that it comes back as a name.
      if (kind === "spiegazione") {
        const code = text.match(/\bD\d+\b/)?.[0] ?? "nessuno";
        return answer({ summary: `${code}: summary`, items: [{ warning: `${code}: warning`, why: "why", advice: `advice ${code}` }] });
      }
      // A question about the app: an answer with a link to the chapter on rules, if the manual
      // came with the question.
      if (kind === "guida") {
        const en = /Write the answer in English/.test(body.messages?.[0]?.content ?? "");
        const ok = text.includes("=== 04-regole.md ===") && !text.includes("![");
        return answer({ answer: ok ? (en ? "Use **New rule**. See [Teachers' rules](04-regole.md)." : "Usa **Nuova regola**. Vedi [Le regole dei docenti](04-regole.md).") : "?" });
      }
      if (kind === "prova") return answer({ ok: "sì" });
      // The assistant: a question about a teacher (a code in the conversation) gets the rule
      // «not before 10 on Monday» and the chapter on rules; one about warnings gets «Risolvi
      // gli avvisi».
      if (kind === "assistente") {
        const asked = text.split("La conversazione:")[1] ?? "";
        const code = asked.match(/\bD\d+\b/)?.[0];
        const en = /Write the answer in English/.test(body.messages?.[0]?.content ?? "");
        if (/avvisi|warnings/i.test(asked)) return answer({ answer: en ? "Try **Solve the warnings**." : "Prova **Risolvi gli avvisi**.", actions: [{ type: "open_remedies" }] });
        return answer({
          answer: en ? `For ${code} use **New rule**.` : `Per ${code} usa **Nuova regola**.`,
          actions: code ? [{ type: "add_rules", teacher: code, rules: [{ type: "unavailable", weight: "hard", day: 0, from: null, to: "10:00" }] }, { type: "open_chapter", file: "04-regole.md" }] : [],
        });
      }
      if (kind === "confronto") {
        const code = text.match(/\bD\d+\b/)?.[0] ?? "nessuno";
        return answer({ summary: "A ≈ B", points: [`${code} +`] });
      }
      const rules = /lunedì|monday/i.test(text) ? [{ type: "unavailable", weight: "hard", day: 0, from: null, to: "10:00" }] : [];
      const unsupported = /uscire presto|leave early/i.test(text) ? (/leave early/i.test(text) ? "leaving early on Tuesday is not a rule of the catalogue" : "uscire presto il martedì non è una regola del catalogo") : "";
      res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ rules, unsupported }) } }] }));
    });
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok(server)));
}

export interface App {
  /** A fresh folder for this test's files. */
  dir: string;
  /** The next file dialog (save or open) answers this path (in `dir` if relative). */
  answerFile(p: string): Promise<string>;
  /** The next confirmation is answered no. */
  answerNo(): Promise<void>;
  /** Path of the last page sent to print, and its HTML. */
  printed(): Promise<{ path: string; html: string }>;
  /** A command sent straight to the backend (to prepare data, or to check it). */
  call<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T>;
  /** Requests received by the fake OpenRouter in this test. */
  aiRequests(): AiRequest[];
}

export const test = base.extend<{ app: App; shot: (name: string) => Promise<void> }, { backend: { port: number; ai: AiRequest[] } }>({
  backend: [
    async ({}, use, info) => {
      const port = 1500 + info.workerIndex;
      const ai: AiRequest[] = [];
      const fake = await fakeOpenRouter(1600 + info.workerIndex, ai);
      const exe = process.env.CAMPANELLA_E2E ?? path.join(root, "target", "debug", `campanella-e2e${process.platform === "win32" ? ".exe" : ""}`);
      // Claude Code is "installed" (a fake that asks the fake OpenRouter); Codex and Antigravity
      // are not.
      const agents = process.platform === "win32" ? "" : `claude=${path.join(root, "tests", "casi-uso", "fake-agent.mjs")}`;
      const proc = spawn(exe, [String(port)], { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, OPENROUTER_BASE_URL: `http://127.0.0.1:${1600 + info.workerIndex}`, CAMPANELLA_AGENTS: agents } });
      await waitForBackend(port, proc);
      await use({ port, ai });
      proc.kill();
      fake.close();
    },
    { scope: "worker" },
  ],
  page: async ({ page, backend }, use) => {
    // Every test starts with no institute open and no OpenRouter key.
    await fetch(`http://127.0.0.1:${backend.port}/call`, { method: "POST", body: JSON.stringify({ cmd: "school_close" }) });
    await fetch(`http://127.0.0.1:${backend.port}/call`, { method: "POST", body: JSON.stringify({ cmd: "ai_key_set", args: { key: null } }) });
    backend.ai.length = 0;
    await page.addInitScript(
      ({ port, lang }) => {
        try {
          localStorage.setItem("campanella:lang", lang);
        } catch {
          /* fresh context */
        }
        const w = window as unknown as Record<string, unknown> & { __dialogs: string[]; __askNo: boolean; __printed: string | null };
        w.__dialogs = [];
        w.__askNo = false;
        w.__printed = null;
        let n = 1;
        w.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
        w.__TAURI_INTERNALS__ = {
          metadata: { currentWindow: { label: "main" }, currentWebview: { windowLabel: "main", label: "main" } },
          transformCallback: () => n++,
          unregisterCallback: () => {},
          convertFileSrc: (p: string) => p,
          invoke: async (cmd: string, a: Record<string, any>) => {
            switch (cmd) {
              case "call": {
                const r = await fetch(`http://127.0.0.1:${port}/call`, { method: "POST", body: JSON.stringify({ cmd: a.cmd, args: a.args }) });
                const out = await r.json();
                if (out.err) throw out.err;
                if (a.cmd === "print") w.__printed = out.ok;
                return out.ok;
              }
              case "plugin:dialog|save":
              case "plugin:dialog|open":
                return w.__dialogs.shift() ?? null;
              case "plugin:dialog|message": {
                const no = w.__askNo;
                w.__askNo = false;
                const custom = a.buttons?.OkCancelCustom;
                if (custom) return no ? custom[1] : custom[0];
                return no ? "Cancel" : "Ok";
              }
              case "plugin:event|listen":
                return n++;
              default:
                // Theme of the window, updater (no update), opener: nothing to do.
                return null;
            }
          },
        };
      },
      { port: backend.port, lang },
    );
    // Any error in the page fails the test.
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await use(page);
    expect(errors, "errori nella pagina").toEqual([]);
  },
  app: async ({ page, backend }, use) => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "campanella-uc-"));
    const app: App = {
      dir,
      async answerFile(p) {
        const full = path.isAbsolute(p) ? p : path.join(dir, p);
        await page.evaluate((x) => (window as unknown as { __dialogs: string[] }).__dialogs.push(x), full);
        return full;
      },
      async answerNo() {
        await page.evaluate(() => ((window as unknown as { __askNo: boolean }).__askNo = true));
      },
      async printed() {
        const p = await page.evaluate(() => (window as unknown as { __printed: string | null }).__printed);
        expect(p, "nessuna pagina stampata").toBeTruthy();
        return { path: p!, html: readFileSync(p!, "utf8") };
      },
      async call(cmd, args = {}) {
        const r = await fetch(`http://127.0.0.1:${backend.port}/call`, { method: "POST", body: JSON.stringify({ cmd, args }) });
        const out = await r.json();
        if (out.err) throw new Error(out.err.it);
        return out.ok;
      },
      aiRequests: () => backend.ai,
    };
    await use(app);
    rmSync(dir, { recursive: true, force: true });
  },
  shot: async ({ page }, use) => {
    await use(async (name: string) => {
      if (!manual) return;
      await page.waitForTimeout(450);
      await page.addStyleTag({ content: "[data-toasts]{display:none!important}" });
      await page.screenshot({ path: path.join(root, "docs", lang === "en" ? "manual" : "manuale", "img", `${name}.png`) });
      await page.evaluate(() => document.querySelectorAll("style").forEach((s) => s.textContent?.includes("[data-toasts]{display:none") && s.remove()));
    });
  },
});

export { expect };

/** Creates the sample institute through the interface and waits for its data. */
export async function openSample(page: Page, app: App, file = "esempio.cmpn") {
  await page.goto("/");
  await app.answerFile(file);
  await page.getByRole("button", { name: T("Prova con la scuola di esempio") }).click();
  await expect(page.locator("[data-school-name]")).toHaveText(T("Istituto comprensivo di esempio"));
  await expect(page.getByText(/plessi ·|sites ·/)).toBeVisible();
}

/** Creates the demo institute (two secondaria sites, drafts and final timetable ready). */
export async function openDemo(page: Page, app: App, file = "demo.cmpn") {
  await page.goto("/");
  await app.answerFile(file);
  await page.getByRole("button", { name: T("Demo per i docenti") }).click();
  await expect(page.locator("[data-school-name]")).toHaveText(T("Istituto comprensivo di Valfiorita (demo)"));
}

/** The id of the first school year of the open institute. */
export async function firstYear(app: App): Promise<number> {
  return (await app.call<{ years: { id: number }[] }>("school")).years[0].id;
}

/** Generates drafts from the Drafts tab and waits for the end. */
export async function generate(page: Page, count: number, seconds = 10) {
  await page.getByRole("button", { name: T("Bozze"), exact: false }).first().click();
  await page.getByLabel(T("Quante bozze")).selectOption(String(count));
  await page.getByLabel(T("Tempo per bozza")).selectOption(String(seconds));
  await page.getByRole("button", { name: T("Genera bozze") }).click();
  await expect(page.locator("[data-progress]")).toBeVisible();
  await expect(page.locator("[data-progress]")).toBeHidden({ timeout: count * seconds * 2 * 1000 + 30_000 });
}

/** Precondition: a final timetable made through the backend (1 draft of 10 s, chosen). */
export async function withFinal(page: Page, app: App) {
  await openSample(page, app);
  const school = await app.call<{ years: { id: number }[] }>("school");
  const year = school.years[0].id;
  await app.call("generate_start", { year, count: 1, seconds: 10 });
  await expect.poll(async () => (await app.call<{ running: boolean }>("generate_status")).running, { timeout: 60_000 }).toBe(false);
  const [best] = await app.call<{ id: number }[]>("drafts", { year });
  await app.call("draft_choose", { id: best.id });
  await page.reload();
  await expect(page.getByRole("heading", { name: T("Orario definitivo {name}", { name: "2026/27" }) })).toBeVisible();
}

