// The backend: one Tauri command, `call`, with the command's name and its arguments (see
// crates/campanella-app/src/api.rs). The use-case tests send the same calls to campanella-e2e.
import { invoke } from "@tauri-apps/api/core";
import { uiLang } from "../i18n";
import { aiEngine, type AiEngine } from "./aiModel";

/** A message in both languages, from the backend. */
export interface Text {
  it: string;
  en: string;
}

export const tx = (t: Text | null | undefined) => (t ? (uiLang() === "en" ? t.en : t.it) : "");

// The AI requests go to the engine chosen in Settings.
const plain = new Set(["ai_status", "ai_key_set", "ai_agents"]);

export async function call<T>(cmd: string, args: Record<string, unknown> = {}): Promise<T> {
  if (cmd.startsWith("ai_") && !plain.has(cmd) && !("engine" in args)) args = { ...args, engine: aiEngine() };
  try {
    return await invoke<T>("call", { cmd, args });
  } catch (e) {
    const err = e as Partial<Text> | string;
    throw new Error(typeof err === "string" ? err : tx(err as Text) || String(e));
  }
}

// ---------- data of a school year (crates/orario-core/src/model.rs) ----------

export type Level = "infanzia" | "primaria" | "secondaria";
export interface Period {
  start: number;
  end: number;
}
export interface Site {
  id: string;
  name: string;
  town: string;
  level: Level;
  /** Periods of each day, 0 = Monday; an empty day is closed. */
  days: Period[][];
}
export interface Teacher {
  id: string;
  name: string;
  /** Weekly hours of service (18 for a full chair). */
  hours?: number | null;
  note?: string;
}
export interface Class {
  id: string;
  name: string;
  site: string;
  open: [number, number][];
}
export interface Activity {
  id: string;
  subject: string;
  teachers: string[];
  classes: string[];
  lessons: number[];
  kind: "main" | "support";
  resource: string | null;
  spread: boolean;
}
export type Weight = "low" | "high" | "hard";
export type Rule =
  | { type: "unavailable"; teacher: string; day: number; from: number | null; to: number | null }
  | { type: "free_days"; teacher: string; count: number; days: number[] }
  | { type: "max_daily_periods"; teacher: string; max: number }
  | { type: "min_daily_periods"; teacher: string; min: number }
  | { type: "max_weekly_gaps"; teacher: string; max: number }
  | { type: "max_consecutive"; teacher: string; max: number }
  | { type: "max_site_changes"; teacher: string; max: number };
export type RuleType = Rule["type"];
export interface Constraint {
  id: string;
  weight: Weight;
  rule: Rule;
  note: string;
}
export interface Problem {
  sites: Site[];
  travel: { from: string; to: string; minutes: number }[];
  default_travel_minutes: number;
  teachers: Teacher[];
  classes: Class[];
  resources: { id: string; name: string }[];
  activities: Activity[];
  constraints: Constraint[];
}

export interface Slot {
  day: number;
  period: number;
}
export interface Placement {
  activity: string;
  index: number;
  slot: Slot | null;
  pinned: boolean;
}
export interface Timetable {
  placements: Placement[];
}

export type Severity = "blocking" | "serious" | "minor";
export interface Violation {
  severity: Severity;
  kind: string;
  constraint: string | null;
  teachers: string[];
  classes: string[];
  day: number | null;
  amount: number;
  penalty: number;
  text: Text;
}
export interface Report {
  violations: Violation[];
  score: number;
}
export interface Counts {
  blocking: number;
  serious: number;
  minor: number;
  score: number;
}

// ---------- institute, years, drafts ----------

export interface YearRow {
  id: number;
  name: string;
  drafts: number;
  hasFinal: boolean;
  versions: number;
}
export interface School {
  path: string;
  name: string;
  years: YearRow[];
}
export interface Year {
  id: number;
  name: string;
  problem: Problem;
  issues: { blocking: boolean; text: Text }[];
  rules: { id: string; weight: Weight; text: Text; note: string }[];
  lessons: number;
  hours: number;
  final: { timetable: Timetable; report: Report; counts: Counts; draft: number | null } | null;
}
export interface DraftRow {
  id: number;
  created: string;
  engine: string;
  seed: number;
  millis: number;
  counts: Counts;
}
export interface Draft {
  id: number;
  year: number;
  created: string;
  engine: string;
  timetable: Timetable;
  report: Report;
  counts: Counts;
}
export interface Job {
  running: boolean;
  year: number | null;
  done: number;
  count: number;
  seconds: number;
  elapsedMs: number;
  cancelled: boolean;
  error: Text | null;
  made: number;
}
export interface Info {
  version: string;
  engine: "cp-sat" | "pumpkin";
  workers: number;
}

export interface BackupInfo {
  name: string;
  created: string;
  app: string;
  years: { name: string; drafts: number; hasFinal: boolean; versions: number }[];
}
export interface Move {
  slot: Slot;
  swap: { activity: string; index: number } | null;
  counts: Counts;
}
export interface VersionRow {
  id: number;
  created: string;
  note: string;
  counts: Counts;
}
export interface Version extends VersionRow {
  year: number;
  problem: Problem;
  timetable: Timetable;
  report: Report;
}
/** A remedy found for the warnings: a rule one step lighter (or none: the same rules, solved
 *  again), with the warnings before and after; its timetable stays in the backend. */
export interface Remedy {
  constraint: string | null;
  rule: Text | null;
  from: Weight | null;
  to: Weight | null;
  before: Counts;
  after: Counts;
  moved: number;
  solved: Text[];
  added: Text[];
}

export interface RemedyStatus {
  running: boolean;
  year: number | null;
  done: number;
  total: number;
  cancelled: boolean;
  error: Text | null;
  found: Remedy[];
}

/** An AI agent that can be installed on the computer (path null: not found). */
export interface Agent {
  kind: Exclude<AiEngine, "openrouter">;
  name: string;
  site: string;
  path: string | null;
  version: string | null;
}

/** Two drafts side by side: only the teachers and the rules that differ. */
export interface TeacherStats {
  days: number;
  free: number;
  gaps: number;
  changes: number;
  warnings: number;
}
export interface Comparison {
  a: Counts;
  b: Counts;
  moved: number;
  teachers: { teacher: string; name: string; a: TeacherStats; b: TeacherStats }[];
  rules: { text: Text; a: boolean; b: boolean }[];
}

export interface Explanation {
  summary: string;
  items: { warning: string; why: string; advice: string }[];
  sent: string;
  model: string;
}

/** The requests of many teachers at once, by teacher (`exists`: the data already have the rule). */
export interface BatchAnswer {
  requests: { teacher: string; name: string; quote: string; rules: (RuleProposal & { exists: boolean })[]; unsupported: string }[];
  unassigned: string[];
  sent: string;
  model: string;
}

export interface RuleProposal {
  weight: Weight;
  rule: Rule;
  text: Text;
}

export const api = {
  info: () => call<Info>("info"),
  school: () => call<School | null>("school"),
  schoolNew: (path: string, name: string, sample = false) => call<School>("school_new", { path, name, sample }),
  schoolOpen: (path: string) => call<School>("school_open", { path }),
  schoolClose: () => call<null>("school_close"),
  schoolRename: (name: string) => call<School>("school_rename", { name }),
  yearNew: (name: string, copyFrom: number | null) => call<{ id: number; school: School }>("year_new", { name, copyFrom }),
  yearRename: (id: number, name: string) => call<School>("year_rename", { id, name }),
  yearDelete: (id: number) => call<School>("year_delete", { id }),
  year: (id: number) => call<Year>("year", { id }),
  yearSave: (id: number, problem: Problem) => call<null>("year_save", { id, problem }),
  schoolNewSample: (path: string, name: string, sample: "comprensivo" | "demo") => call<School>("school_new", { path, name, sample }),
  backupExport: (path: string) => call<string>("backup_export", { path }),
  backupRead: (path: string) => call<BackupInfo>("backup_read", { path }),
  backupRestore: (backup: string, path: string) => call<School>("backup_restore", { backup, path }),
  evaluate: (year: number, timetable: Timetable) => call<{ report: Report; counts: Counts }>("evaluate", { year, timetable }),
  moves: (year: number, timetable: Timetable, activity: string, index: number) => call<Move[]>("moves", { year, timetable, activity, index }),
  finalSave: (year: number, timetable: Timetable) => call<null>("final_save", { year, timetable }),
  versions: (year: number) => call<VersionRow[]>("versions", { year }),
  version: (id: number) => call<Version>("version", { id }),
  versionSave: (year: number, note: string) => call<School>("version_save", { year, note }),
  versionDelete: (id: number) => call<School>("version_delete", { id }),
  versionRestore: (id: number) => call<School>("version_restore", { id }),
  substitute: (year: number, teacher: string, name: string, from: string, keepRules: boolean) => call<{ teacher: string; school: School }>("substitute", { year, teacher, name, from, keepRules }),
  aiStatus: () => call<{ configured: boolean; model: string; models: { id: string; name: string }[] }>("ai_status"),
  aiKeySet: (key: string | null) => call<null>("ai_key_set", { key }),
  aiAgents: () => call<Agent[]>("ai_agents"),
  aiTest: (engine: AiEngine, model: string) => call<{ ok: boolean; model: string }>("ai_test", { engine, model: model || null }),
  remediesStart: (year: number, draft: number | null, seconds?: number) => call<null>("remedies_start", { year, draft, seconds }),
  remediesStatus: () => call<RemedyStatus>("remedies_status"),
  remediesCancel: () => call<null>("remedies_cancel"),
  remediesApply: (year: number, index: number) => call<{ draft: number }>("remedies_apply", { year, index }),
  aiExplain: (year: number, draft: number | null, lang: string, model: string) => call<Explanation>("ai_explain", { year, draft, lang, model: model || null }),
  aiChat: (messages: { role: string; text: string }[], page: { view: string; year: number | null; draft: number | null; teacher: string | null }, chapters: { file: string; text: string }[], lang: string, model: string) =>
    call<{ answer: string; actions: unknown[]; dropped: string[]; sent: string; model: string }>("ai_chat", { messages, page, chapters, lang, model: model || null }),
  aiHelp: (question: string, chapters: { file: string; text: string }[], lang: string, model: string) => call<{ answer: string; model: string }>("ai_help", { question, chapters, lang, model: model || null }),
  draftsCompare: (a: number, b: number) => call<Comparison>("drafts_compare", { a, b }),
  aiCompare: (a: number, b: number, lang: string, model: string) => call<{ summary: string; points: string[]; sent: string; model: string }>("ai_compare", { a, b, lang, model: model || null }),
  aiRulesBatch: (year: number, text: string, model: string) => call<BatchAnswer>("ai_rules_batch", { year, text, model: model || null }),
  aiRules: (year: number, teacher: string, text: string, model: string) => call<{ rules: RuleProposal[]; unsupported: string; sent: string; model: string }>("ai_rules", { year, teacher, text, model: model || null }),
  generateStart: (year: number, count: number, seconds: number, keep = false) => call<null>("generate_start", { year, count, seconds, keep }),
  generateStatus: () => call<Job>("generate_status"),
  generateCancel: () => call<null>("generate_cancel"),
  drafts: (year: number) => call<DraftRow[]>("drafts", { year }),
  draft: (id: number) => call<Draft>("draft", { id }),
  draftDelete: (id: number) => call<null>("draft_delete", { id }),
  draftChoose: (id: number) => call<School>("draft_choose", { id }),
  finalClear: (year: number) => call<School>("final_clear", { year }),
  print: (name: string, html: string) => call<string>("print", { name, html }),
};
