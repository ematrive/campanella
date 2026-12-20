// What the data editors share: ids, hours, lesson lengths, small pieces of interface.
import type { ReactNode } from "react";
import type { Activity, Problem } from "../../lib/api";

/** An id from a name, not among `taken`: "Anna Bellandi" → "anna-bellandi" (or "-2"…). */
export function newId(name: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const base =
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "x";
  for (let n = 1; ; n++) {
    const id = n === 1 ? base : `${base}-${n}`;
    if (!used.has(id)) return id;
  }
}

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** "2+1+1" → [2, 1, 1]; null if not valid (lessons of 1 to 6 periods). */
export function parseLessons(s: string): number[] | null {
  const parts = s
    .split(/[+,\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (!parts.length) return null;
  const n = parts.map(Number);
  return n.every((x) => Number.isInteger(x) && x >= 1 && x <= 6) ? n : null;
}

export const formatLessons = (l: number[]) => l.join("+");

/** "HH:MM" ↔ minutes. */
export const toMinutes = (s: string) => {
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
export const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export const teacherHours = (p: Problem, id: string) => sum(p.activities.filter((a) => a.teachers.includes(id)).map((a) => sum(a.lessons)));
export const classHours = (p: Problem, id: string) => sum(p.activities.filter((a) => a.classes.includes(id) && a.kind !== "support").map((a) => sum(a.lessons)));

/** Periods a class is at school: its own list, or every period of its plesso. */
export function classOpen(p: Problem, id: string): number {
  const c = p.classes.find((x) => x.id === id);
  if (!c) return 0;
  if (c.open.length) return c.open.length;
  const s = p.sites.find((x) => x.id === c.site);
  return s ? sum(s.days.map((d) => d.length)) : 0;
}

export const className = (p: Problem, id: string) => {
  const c = p.classes.find((x) => x.id === id);
  if (!c) return id;
  const twin = p.classes.some((x) => x.id !== c.id && x.name === c.name);
  return twin ? `${c.name} · ${p.sites.find((s) => s.id === c.site)?.name ?? c.site}` : c.name;
};
export const teacherName = (p: Problem, id: string) => p.teachers.find((x) => x.id === id)?.name ?? id;
export const activityLabel = (p: Problem, a: Activity) => `${a.subject} ${a.classes.map((c) => className(p, c)).join("+")}`;

/** A section of the data: title, what it is for, buttons, content. */
export function Section({ title, help, actions, children }: { title: string; help?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        <div className="flex-1" />
        {actions}
      </div>
      {help && <p className="text-sm text-zinc-500">{help}</p>}
      {children}
    </section>
  );
}

export function Field({ label, id, children, hint }: { label: string; id: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-md border border-dashed border-zinc-300 p-4 text-center text-sm text-zinc-500 dark:border-zinc-700">{children}</p>;
}
