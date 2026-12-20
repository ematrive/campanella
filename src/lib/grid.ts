// The week of one class or one teacher as a table: rows are the periods (by time: plessi with
// different bells give different rows), columns the open days.
import type { Problem, Timetable } from "./api";

export type Mode = "class" | "teacher";

export interface Entry {
  subject: string;
  classes: string;
  teachers: string;
  site: string;
  /** Second or later period of a lesson longer than one period. */
  cont: boolean;
  support: boolean;
  /** Its own time, when it differs from the row's (a lesson in another plesso). */
  time?: string;
  start: number;
  end: number;
  /** The lesson: lesson `index` of activity `activity`. */
  activity: string;
  index: number;
  pinned: boolean;
}

/** A lesson in the timetable (activity, index of its lessons). */
export interface LessonRef {
  activity: string;
  index: number;
}

/** Two lessons of the cell at the same time (not just in the same row). */
export const clash = (list: Entry[]) => list.some((a, i) => list.slice(i + 1).some((b) => Math.min(a.end, b.end) > Math.max(a.start, b.start)));

export interface Week {
  days: number[];
  rows: { start: number; end: number }[];
  /** "day|row" → lessons in that cell (more than one is a clash). */
  cells: Map<string, Entry[]>;
  /** "day|row" with no period at this time (class mode: the plesso has no lesson then). */
  closed: Set<string>;
  /** Lessons without a place in this timetable. */
  unplaced: string[];
  loose: (LessonRef & { label: string })[];
  /** Row of the table for a period of this length at this time. */
  rowOf: (x: { start: number; end: number }) => number;
}

export const hhmm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;

/** Classes or teachers by name; two classes with the same name (1A of the primaria and of the
 *  secondaria) get the name of their plesso too. */
export function entities(p: Problem, mode: Mode) {
  const same = (name: string) => p.classes.filter((c) => c.name === name).length > 1;
  const list =
    mode === "class"
      ? p.classes.map((c) => ({ id: c.id, name: same(c.name) ? `${c.name} · ${p.sites.find((s) => s.id === c.site)?.name ?? c.site}` : c.name }))
      : p.teachers.map((t) => ({ id: t.id, name: t.name }));
  return list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

export function week(p: Problem, t: Timetable, mode: Mode, id: string): Week {
  const site = new Map(p.sites.map((s) => [s.id, s]));
  const cls = new Map(p.classes.map((c) => [c.id, c]));
  const teacher = new Map(p.teachers.map((x) => [x.id, x]));
  const act = new Map(p.activities.map((a) => [a.id, a]));
  const mine = (a: { classes: string[]; teachers: string[] }) => (mode === "class" ? a.classes.includes(id) : a.teachers.includes(id));

  const key = (s: number, e: number) => `${s}-${e}`;
  const rowsSet = new Map<string, { start: number; end: number }>();
  const cells = new Map<string, Entry[]>();
  const unplaced: string[] = [];
  const loose: (LessonRef & { label: string })[] = [];
  const usedSites = new Map<string, number>();
  const placed: { day: number; start: number; end: number; entry: Omit<Entry, "start" | "end"> }[] = [];

  for (const pl of t.placements) {
    const a = act.get(pl.activity);
    if (!a || !mine(a)) continue;
    const classes = a.classes.map((c) => cls.get(c)?.name ?? c).join(", ");
    const teachers = a.teachers.map((x) => teacher.get(x)?.name ?? x).join(", ");
    const s = site.get(cls.get(a.classes[0])?.site ?? "");
    if (!pl.slot || !s) {
      const label = `${a.subject} · ${mode === "class" ? teachers : classes}`;
      unplaced.push(label);
      loose.push({ activity: a.id, index: pl.index, label });
      continue;
    }
    usedSites.set(s.id, (usedSites.get(s.id) ?? 0) + 1);
    const len = a.lessons[pl.index] ?? 1;
    const day = s.days[pl.slot.day] ?? [];
    for (let k = 0; k < len; k++) {
      const per = day[pl.slot.period + k];
      if (!per) continue;
      placed.push({ day: pl.slot.day, start: per.start, end: per.end, entry: { subject: a.subject, classes, teachers, site: s.name, cont: k > 0, support: a.kind === "support", activity: a.id, index: pl.index, pinned: pl.pinned } });
    }
  }

  // Lessons added to the data after this timetable was made: not placed yet.
  const seen = new Set(t.placements.map((pl) => `${pl.activity}|${pl.index}`));
  for (const a of p.activities) {
    if (!mine(a)) continue;
    a.lessons.forEach((_, i) => {
      if (seen.has(`${a.id}|${i}`)) return;
      const label = `${a.subject} · ${mode === "class" ? a.teachers.map((x) => teacher.get(x)?.name ?? x).join(", ") : a.classes.map((c) => cls.get(c)?.name ?? c).join(", ")}`;
      unplaced.push(label);
      loose.push({ activity: a.id, index: i, label });
    });
  }

  // Rows: the periods of the class's plesso, or of the teacher's main plesso (the one with most
  // lessons). A lesson in another plesso goes in the row it overlaps most (then the nearest), with
  // its own time written in the cell, as the solver aligns a teacher's day (Grid::axis).
  // A teacher with no lesson placed yet: the plessi of their classes, so the week still shows.
  if (mode === "teacher" && !usedSites.size) {
    for (const a of p.activities) if (mine(a)) for (const c of a.classes) usedSites.set(cls.get(c)?.site ?? "", 0);
    usedSites.delete("");
  }
  const home = mode === "class" ? site.get(cls.get(id)?.site ?? "") : site.get([...usedSites.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "");
  const daysOpen = new Set<number>();
  for (const s of mode === "class" ? (home ? [home] : []) : [...usedSites.keys()].map((x) => site.get(x)!)) {
    s.days.forEach((d, i) => d.length && daysOpen.add(i));
  }
  if (home) home.days.forEach((d) => d.forEach((per) => rowsSet.set(key(per.start, per.end), per)));
  for (const x of placed) daysOpen.add(x.day);
  const overlap = (a: { start: number; end: number }, b: { start: number; end: number }) => Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
  // A lesson that does not cover at least half of a row gets a row of its own.
  const base = [...rowsSet.values()];
  for (const x of placed) if (!base.some((r) => overlap(r, x) * 2 >= x.end - x.start)) rowsSet.set(key(x.start, x.end), { start: x.start, end: x.end });
  const rows = [...rowsSet.values()].sort((a, b) => a.start - b.start || a.end - b.end);
  const rowOf = (x: { start: number; end: number }) => {
    let best = 0;
    let bestKey = [-1, 0];
    rows.forEach((r, i) => {
      const k = [overlap(r, x), -Math.abs(x.start - r.start)];
      if (k[0] > bestKey[0] || (k[0] === bestKey[0] && k[1] > bestKey[1])) [best, bestKey] = [i, k];
    });
    return best;
  };
  for (const x of placed) {
    const i = rowOf(x);
    const r = rows[i];
    const entry: Entry = { ...x.entry, start: x.start, end: x.end, ...(r.start === x.start && r.end === x.end ? {} : { time: `${hhmm(x.start)}–${hhmm(x.end)}` }) };
    const k = `${x.day}|${i}`;
    cells.set(k, [...(cells.get(k) ?? []), entry]);
  }
  const days = [...daysOpen].sort();
  const closed = new Set<string>();
  if (mode === "class" && home) {
    for (const d of days) {
      const here = new Set((home.days[d] ?? []).map((per) => key(per.start, per.end)));
      rows.forEach((r, i) => !here.has(key(r.start, r.end)) && !cells.has(`${d}|${i}`) && closed.add(`${d}|${i}`));
    }
  }
  return { days, rows, cells, closed, unplaced, loose, rowOf };
}

/** The timetable with one lesson moved there and pinned (and the lesson it swaps with put in
 *  its old place, pinned too). Mirrors `apply_move` in crates/campanella-app/src/api.rs. */
export function applyMove(t: Timetable, l: LessonRef, slot: { day: number; period: number }, swap: LessonRef | null): Timetable {
  const placements = t.placements.map((p) => ({ ...p }));
  const old = placements.find((p) => p.activity === l.activity && p.index === l.index)?.slot ?? null;
  const set = (x: LessonRef, s: { day: number; period: number } | null) => {
    const p = placements.find((y) => y.activity === x.activity && y.index === x.index);
    if (p) {
      p.slot = s;
      p.pinned = true;
    } else placements.push({ activity: x.activity, index: x.index, slot: s, pinned: true });
  };
  set(l, slot);
  if (swap) set(swap, old);
  return { placements };
}

/** The timetable with a lesson pinned or not. */
export function togglePin(t: Timetable, l: LessonRef): Timetable {
  return { placements: t.placements.map((p) => (p.activity === l.activity && p.index === l.index ? { ...p, pinned: !p.pinned } : p)) };
}
