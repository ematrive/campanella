// A timetable seen class by class or teacher by teacher, with the warnings of the one shown and
// the printouts.
import { ChevronLeft, ChevronRight, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { t } from "../../i18n";
import { api, type Problem, type Report, type Timetable } from "../../lib/api";
import { entities, week, type Mode } from "../../lib/grid";
import { toast } from "../../lib/toast";
import { printHtml } from "./print";
import { Warnings } from "./Warnings";
import { WEEK_CSS, WEEK_CSS_DARK, WeekTable } from "./WeekTable";

const LAST = "campanella:view";

export function TimetablePane({ problem, timetable, report, school, year, status }: { problem: Problem; timetable: Timetable; report: Report; school: string; year: string; status: string }) {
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
      <style>{WEEK_CSS + WEEK_CSS_DARK}</style>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-md border border-zinc-300 p-0.5 dark:border-zinc-700" role="tablist">
          {(["class", "teacher"] as Mode[]).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} className={`rounded px-3 py-1 font-medium ${mode === m ? "bg-sky-600 text-white" : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"}`} onClick={() => setModeAndSave(m)}>
              {m === "class" ? t("Classi") : t("Docenti")}
            </button>
          ))}
        </div>
        <button className="btn btn-sm" title={t("Precedente")} disabled={ix <= 0} onClick={() => choose(mode, list[ix - 1].id)}>
          <ChevronLeft className="size-4" />
        </button>
        <select className="field w-56" aria-label={mode === "class" ? t("Classe") : t("Docente")} value={id} onChange={(e) => choose(mode, e.target.value)}>
          {list.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        <button className="btn btn-sm" title={t("Successivo")} disabled={ix >= list.length - 1} onClick={() => choose(mode, list[ix + 1].id)}>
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
      <div className="grid min-h-0 flex-1 grid-cols-[1fr_300px] gap-4">
        <div className="min-h-0 overflow-auto">{wk && <WeekTable week={wk} mode={mode} multiSite={problem.sites.length > 1} />}</div>
        <aside className="min-h-0 overflow-auto">
          <h3 className="mb-2 font-semibold">{t("Avvisi per {name}", { name: current.name })}</h3>
          <Warnings violations={mine} />
        </aside>
      </div>
    </div>
  );
}
