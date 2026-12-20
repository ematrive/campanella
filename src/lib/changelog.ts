// The release notes (CHANGELOG.md / CHANGELOG.en.md, built into the app): shown after an update
// and from Settings. A release is a "## X.Y.Z — date" section; unreleased sections are skipped.
import en from "../../CHANGELOG.en.md?raw";
import it from "../../CHANGELOG.md?raw";
import type { Lang } from "../i18n";

export interface Release {
  version: string;
  title: string;
  text: string;
}

export function releases(lang: Lang): Release[] {
  const out: Release[] = [];
  for (const part of (lang === "en" ? en : it).split(/^## /m).slice(1)) {
    const [title, ...rest] = part.split("\n");
    const version = title.match(/\d+\.\d+\.\d+/)?.[0];
    if (version) out.push({ version, title: title.trim(), text: rest.join("\n").trim() });
  }
  return out;
}

/** a > b, for versions X.Y.Z. */
export function newer(a: string, b: string): boolean {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

const SEEN = "campanella:seen-version";

/** At startup: the version seen last time, if the app has been updated since (else null). */
export function updatedFrom(current: string): string | null {
  try {
    const seen = localStorage.getItem(SEEN);
    localStorage.setItem(SEEN, current);
    return seen && newer(current, seen) ? seen : null;
  } catch {
    return null;
  }
}
