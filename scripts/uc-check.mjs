// The use cases (docs/casi-uso) and their tests (tests/casi-uso) match one to one: every
// UC-NNN-*.md names its test, the test exists and its title starts with the ID, every test has its
// use case, the inventory in 00-introduzione.md lists them all, and relative links resolve.
//   node scripts/uc-check.mjs   (part of pnpm docs:check)
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const docs = path.join(root, "docs/casi-uso");
const tests = path.join(root, "tests/casi-uso");
const errors = [];

const ucs = readdirSync(docs).filter((f) => /^UC-\d{3}-.+\.md$/.test(f));
const specs = readdirSync(tests).filter((f) => f.endsWith(".spec.ts"));
const intro = readFileSync(path.join(docs, "00-introduzione.md"), "utf8");

for (const f of ucs) {
  const id = f.slice(0, 6);
  const text = readFileSync(path.join(docs, f), "utf8");
  if (!text.startsWith(`# ${id} — `)) errors.push(`${f}: il titolo deve cominciare con "# ${id} — "`);
  const test = text.match(/\*\*Test\*\* \| \[[^\]]*\]\(([^)]+)\)/)?.[1];
  if (!test) errors.push(`${f}: manca la riga **Test** con il link al test`);
  else {
    const spec = path.resolve(docs, test);
    if (!existsSync(spec)) errors.push(`${f}: il test ${test} non esiste`);
    else if (!readFileSync(spec, "utf8").includes(`test("${id} `)) errors.push(`${f}: il titolo del test non comincia con ${id}`);
  }
  if (!/\| \*\*Stato\*\* \| (bozza|automatizzato) \|/.test(text)) errors.push(`${f}: Stato deve essere bozza o automatizzato`);
  if (!intro.includes(`](${f})`)) errors.push(`00-introduzione.md: ${id} manca nell'inventario`);
  for (const s of ["## Precondizioni", "## Postcondizioni", "## Trigger", "## Scenario principale", "## Scenari alternativi", "## Regole", "## Criteri di validazione", "## Riferimenti"])
    if (!text.includes(s)) errors.push(`${f}: manca la sezione "${s}"`);
}
for (const s of specs) {
  const id = s.slice(0, 6).toUpperCase();
  if (!ucs.some((f) => f.startsWith(id + "-"))) errors.push(`tests/casi-uso/${s}: nessun caso d'uso ${id} in docs/casi-uso`);
}
for (const f of [...ucs, "00-introduzione.md"]) {
  const text = readFileSync(path.join(docs, f), "utf8");
  for (const [, href] of text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
    if (/^https?:/.test(href) || href.includes("<")) continue;
    if (!existsSync(path.resolve(docs, href))) errors.push(`${f}: link non valido ${href}`);
  }
}
const total = intro.match(/Totale: (\d+) casi d'uso/)?.[1];
if (Number(total) !== ucs.length) errors.push(`00-introduzione.md: il totale (${total}) non è ${ucs.length}`);

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`Casi d'uso a posto: ${ucs.length} casi d'uso, ${specs.length} test.`);
