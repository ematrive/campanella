#!/usr/bin/env node
// A fake Claude Code for the use-case tests (campanella-e2e gets it with CAMPANELLA_AGENTS): it
// takes the prompt on stdin like `claude -p --output-format json --json-schema …` and asks the
// fake OpenRouter of fixtures.ts (OPENROUTER_BASE_URL), which records the request (marked
// `agent`) and picks the answer by the schema's title.
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
if (args.includes("--version")) {
  console.log("2.1.0 (Claude Code)");
  process.exit(0);
}
const schema = JSON.parse(args[args.indexOf("--json-schema") + 1] ?? "{}");
const prompt = readFileSync(0, "utf8");
// The prompt: instructions, data, schema, separated as in agents.rs (`prompt`).
const [system, user] = prompt.split("\n\n---\n\n");
const r = await fetch(`${process.env.OPENROUTER_BASE_URL}/chat/completions`, {
  method: "POST",
  headers: { authorization: "Bearer chiave-di-prova", "content-type": "application/json" },
  body: JSON.stringify({ agent: "claude", model: "agente", messages: [{ role: "system", content: system }, { role: "user", content: user }], response_format: { json_schema: { name: schema.title } } }),
});
const out = await r.json();
console.log(JSON.stringify({ type: "result", is_error: false, result: "", structured_output: JSON.parse(out.choices[0].message.content) }));
