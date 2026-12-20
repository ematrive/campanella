// The body of a GitHub release: the notes of version X.Y.Z from CHANGELOG.md and CHANGELOG.en.md,
// between markers the app reads to show them in its language (src/lib/update.ts), then the note
// for the first launch on Mac.
//   node scripts/release-notes.mjs 0.1.0 > notes.md
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const version = (process.argv[2] ?? "").replace(/^v/, "");
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error("uso: node scripts/release-notes.mjs X.Y.Z");

function section(file) {
  const text = readFileSync(path.join(root, file), "utf8");
  for (const part of text.split(/^## /m).slice(1)) {
    const [title, ...rest] = part.split("\n");
    if (title.match(/\d+\.\d+\.\d+/)?.[0] === version) return rest.join("\n").trim();
  }
  throw new Error(`${file}: manca la sezione «## ${version} — …»`);
}

process.stdout.write(`<!-- it -->
${section("CHANGELOG.md")}

<!-- en -->
${section("CHANGELOG.en.md")}

<!-- end -->
---

**Mac**: l'app non è firmata da Apple. La prima volta: Impostazioni di Sistema → Privacy e sicurezza → **Apri comunque** (oppure clic destro sull'app → Apri). / The app is not signed by Apple. The first time: System Settings → Privacy & Security → **Open Anyway** (or right-click the app → Open).
`);
