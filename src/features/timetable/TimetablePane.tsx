// A timetable seen class by class or teacher by teacher, with the warnings of the one shown and
// the printouts.
import { ChevronLeft, ChevronRight, Pin, PinOff, Printer } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { setPage } from "../../lib/pageContext";
import { t } from "../../i18n";
import { api, type Counts, type Move, type Problem, type Report, type Timetable } from "../../lib/api";
import { applyMove, entities, togglePin, week, type LessonRef, type Mode } from "../../lib/grid";
import { toast } from "../../lib/toast";
import { printHtml } from "./print";
import { Warnings } from "./Warnings";
import { EDIT_CSS, WEEK_CSS, WEEK_CSS_DARK, WeekTable, type EditState } from "./WeekTable";

/** Editing by hand (the final timetable): the year, the warnings now, how to save a change. */
export interface Editing {
  year: number;
  counts: Counts;
  save: (t: Timetable) => Promise<void>;
}

const LAST = "campanella:view";

export function TimetablePane({ problem, timetable, report, school, year, status, editing }: { problem: Problem; timetable: Timetable; report: Report; school: string; year: string; status: string; editing?: Editing }) {
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(LAST) ?? "{}") as { mode?: Mode; class?: string; teacher?: string };
    } catch {
      return {};
    }
  })();
  const [mode, setMode] = useState<Mode>(saved.mode ?? "class");
  const list = useMemo(() => entities(problem, mode), [problem, mode]);
  const [picked, setPicked] = useState<Record<Mode, string | undefined>>({ class: saved.class, teacher: saved.teacher });
  const id = list.some((e) => e.id === picked[mode]) ? picked[mode]! : list[0]?.id;
  const ix = list.findIndex((e) => e.id === id);
  useEffect(() => {
    setPage({ teacher: mode === "teacher" ? (id ?? null) : null });
    return () => setPage({ teacher: null });
  }, [mode, id]);
  const choose = (m: Mode, v: string | undefined) => {
    const next = { ...picked, [m]: v };
    setPicked(next);
    try {
      localStorage.setItem(LAST, JSON.stringify({ mode: m, ...next }));
    } catch {
      /* not persisted */
    }
  };
  const setModeAndSave = (m: Mode) => {
    setMode(m);
    choose(m, picked[m]);
  };
  const wk = useMemo(() => (id ? week(problem, timetable, mode, id) : null), [problem, timetable, mode, id]);
  const mine = report.violations.filter((v) => (mode === "class" ? v.classes : v.teachers).includes(id ?? ""));

  // Editing: a lesson picked, and where it can go.
  const [selected, setSelected] = useState<LessonRef | null>(null);
  const [moves, setMoves] = useState<Move[] | null>(null);
  const clear = useCallback(() => {
    setSelected(null);
    setMoves(null);
  }, []);
  useEffect(clear, [editing?.year, timetable, mode, id, clear]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && clear();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [clear]);
  const pick = (l: LessonRef) => {
    if (!editing) return;
    if (selected && selected.activity === l.activity && selected.index === l.index) return clear();
    setSelected(l);
    setMoves(null);
    api.moves(editing.year, timetable, l.activity, l.index).then(setMoves, (e) => toast((e as Error).message, "error"));
  };
  const cellOf = useCallback(
    (m: Move) => {
      if (!wk || !selected) return null;
      const a = problem.activities.find((x) => x.id === selected.activity);
      const site = problem.sites.find((s) => s.id === problem.classes.find((c) => c.id === a?.classes[0])?.site);
      const per = site?.days[m.slot.day]?.[m.slot.period];
      if (!per || !wk.days.includes(m.slot.day)) return null;
      return `${m.slot.day}|${wk.rowOf(per)}`;
    },
    [wk, selected, problem],
  );
  const targets = useMemo(() => {
    const out = new Map<string, "better" | "same" | "worse" | "bad">();
    if (!editing || !moves) return out;
    const rank = { better: 0, same: 1, worse: 2, bad: 3 } as const;
    for (const m of moves) {
      const k = cellOf(m);
      if (!k) continue;
      const kind = m.counts.blocking > editing.counts.blocking ? "bad" : m.counts.score < editing.counts.score ? "better" : m.counts.score === editing.counts.score ? "same" : "worse";
      const was = out.get(k);
      if (!was || rank[kind] < rank[was]) out.set(k, kind);
    }
    return out;
  }, [moves, editing, cellOf]);
  const drop = async (cell: string) => {
    if (!editing || !selected || !moves) return;
    const best = moves.filter((m) => cellOf(m) === cell).sort((a, b) => a.counts.score - b.counts.score)[0];
    if (!best) return;
    const l = selected;
    clear();
    await editing.save(applyMove(timetable, l, best.slot, best.swap));
  };
  const pinned = selected ? timetable.placements.find((p) => p.activity === selected.activity && p.index === selected.index)?.pinned : false;
  const edit: EditState | undefined = editing ? { selected, targets, onPick: pick, onTarget: drop } : undefined;

  const print = async (ids: string[], name: string) => {
    try {
      await api.print(name, printHtml({ school, year, status, problem, timetable, mode, ids }));
      toast(t("Pagina di stampa aperta nel browser: da lì stampa o salva come PDF."));
    } catch (e) {
      toast(String((e as Error).message), "error");
    }
  };

  if (!list.length) return <p className="text-zinc-500">{mode === "class" ? t("Nessuna classe.") : t("Nessun docente.")}</p>;
  const current = list[ix];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <style>{WEEK_CSS + WEEK_CSS_DARK + EDIT_CSS}</style>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex h-9 items-stretch rounded-md border border-zinc-300 p-0.5 dark:border-zinc-700" role="tablist">
          {(["class", "teacher"] as Mode[]).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} className={`rounded px-3 font-medium ${mode === m ? "bg-sky-600 text-white" : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"}`} onClick={() => setModeAndSave(m)}>
              {m === "class" ? t("Classi") : t("Docenti")}
            </button>
          ))}
        </div>
        <button className="btn btn-icon" title={t("Precedente")} disabled={ix <= 0} onClick={() => choose(mode, list[ix - 1].id)}>
          <ChevronLeft className="size-4" />
        </button>
        <select className="field w-56" aria-label={mode === "class" ? t("Classe") : t("Docente")} value={id} onChange={(e) => choose(mode, e.target.value)}>
          {list.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        <button className="btn btn-icon" title={t("Successivo")} disabled={ix >= list.length - 1} onClick={() => choose(mode, list[ix + 1].id)}>
          <ChevronRight className="size-4" />
        </button>
        <div className="flex-1" />
        <button className="btn" onClick={() => print([current.id], current.name)}>
          <Printer className="size-4" /> {t("Stampa")}
        </button>
        <button className="btn" onClick={() => print(list.map((e) => e.id), mode === "class" ? t("orario-classi") : t("orario-docenti"))}>
          <Printer className="size-4" /> {mode === "class" ? t("Stampa tutte le classi") : t("Stampa tutti i docenti")}
        </button>
      </div>
      {editing && (
        <div className="flex min-h-9 flex-wrap items-center gap-2 rounded-md bg-sky-50 px-3 py-1 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-200" data-edit-hint>
          {selected ? (
            <>
              <span className="flex-1">{moves ? t("Scegli dove spostarla: verde la migliora, giallo la peggiora, rosso crea un problema bloccante. Sulla lezione di un'altra materia, le due si scambiano. Esc per lasciarla dov'è.") : t("Cerco dove può andare…")}</span>
              <button className="btn btn-sm" onClick={() => editing.save(togglePin(timetable, selected)).then(clear)}>
                {pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />} {pinned ? t("Sblocca") : t("Fissa")}
              </button>
            </>
          ) : (
            <span>{t("Clicca una lezione per spostarla. Le lezioni spostate a mano restano fisse (●) anche se rigeneri il resto.")}</span>
          )}
        </div>
      )}
      <div className="grid min-h-0 flex-1 grid-cols-[1fr_300px] gap-4">
        <div className="min-h-0 overflow-auto">{wk && <WeekTable week={wk} mode={mode} multiSite={problem.sites.length > 1} edit={edit} />}</div>
        <aside className="min-h-0 overflow-auto">
          <h3 className="mb-2 font-semibold">{t("Avvisi per {name}", { name: current.name })}</h3>
          <Warnings violations={mine} />
        </aside>
      </div>
    </div>
  );
}
