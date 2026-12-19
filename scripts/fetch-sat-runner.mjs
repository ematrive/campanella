// Downloads sat_runner (OR-Tools CP-SAT, built by .github/workflows/sat-runner.yml) into
// src-tauri/binaries/, named as Tauri wants its external programs (sat_runner-<target>[.exe]).
// The app cannot be compiled without it (externalBin in tauri.conf.json).
//   node scripts/fetch-sat-runner.mjs            the one of this computer (on the Mac: arm64,
//                                                x86_64 and universal); prints its path
//   node scripts/fetch-sat-runner.mjs <target>…  the ones named
import { chmodSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const VERSION = "9.15";
const BASE = `https://github.com/ematrive/campanella/releases/download/sat-runner-v${VERSION}`;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "src-tauri", "binaries");

function hostTargets() {
  if (process.platform === "darwin") return ["aarch64-apple-darwin", "x86_64-apple-darwin", "universal-apple-darwin"];
  if (process.platform === "win32") return ["x86_64-pc-windows-msvc"];
  if (process.platform === "linux" && process.arch === "x64") return ["x86_64-unknown-linux-gnu"];
  throw new Error(`nessun sat_runner per ${process.platform}/${process.arch}`);
}
const hostTarget = () => (process.platform === "darwin" ? (process.arch === "arm64" ? "aarch64-apple-darwin" : "x86_64-apple-darwin") : hostTargets()[0]);

const targets = process.argv.length > 2 ? process.argv.slice(2) : hostTargets();
mkdirSync(dir, { recursive: true });
for (const t of targets) {
  const name = `sat_runner-${t}${t.includes("windows") ? ".exe" : ""}`;
  const dest = path.join(dir, name);
  if (existsSync(dest) && !process.env.FORCE) {
    console.error(`${name}: c'è già`);
    continue;
  }
  const r = await fetch(`${BASE}/${name}`);
  if (!r.ok) throw new Error(`${name}: ${r.status} ${r.statusText}`);
  writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
  chmodSync(dest, 0o755);
  console.error(`${name}: scaricato`);
}
if (process.argv.length <= 2) console.log(path.join(dir, `sat_runner-${hostTarget()}${process.platform === "win32" ? ".exe" : ""}`));
