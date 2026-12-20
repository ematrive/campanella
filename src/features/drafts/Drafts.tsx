// Drafts of a school year: generate them (in the background, with progress), compare them,
// choose the final one.
import { Check, GitCompare, LifeBuoy, Loader2, Play, Square, Trash2, Wand2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ask } from "@tauri-apps/plugin-dialog";
import { locale, t } from "../../i18n";
import { api, tx, type Draft, type DraftRow, type Info, type Job, type Year } from "../../lib/api";
import { toast } from "../../lib/toast";
import { TimetablePane } from "../timetable/TimetablePane";
import { CountBadges, Warnings } from "../timetable/Warnings";
import { WarningsHelp } from "../warnings/WarningsHelp";
import { CompareDialog } from "./CompareDialog";
import { setPage, useOpenRequest } from "../../lib/pageContext";

const SECONDS = [10, 30, 60, 120, 300];
const PREFS = "campanella:generate";

function readPrefs(): { count: number; seconds: number } {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS) ?? "{}");
    return { count: Number(p.count) || 3, seconds: Number(p.seconds) || 30 };
  } catch {
    return { count: 3, seconds: 30 };
  }
}

export const when = (s: string) => new Date(s.replace(" ", "T") + "Z").toLocaleString(locale(), { dateStyle: "short", timeStyle: "short" });

export function Drafts({ year, school, info, onChanged }: { year: Year; school: string; info: Info | null; onChanged: () => void }) {
  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [prefs, setPrefs] = useState(readPrefs);
  const [tab, setTab] = useState<"timetable" | "warnings">("timetable");
  // Mid-year: start from the final timetable and change as little as possible.
  const [keep, setKeep] = useState(false);
  const [help, setHelp] = useState(false);
  const [comparing, setComparing] = useState(false);
  useEffect(() => setPage({ draft: selected }), [selected]);
  useOpenRequest("compare", useCallback(() => setComparing(true), []), !!draft && drafts.length > 1);
  useOpenRequest("remedies", useCallback(() => setHelp(true), []), !!draft);
  const wasRunning = useRef(false);

  const load = useCallback(async () => {
    const list = await api.drafts(year.id);
    setDrafts(list);
    setSelected((s) => (s !== null && list.some((d) => d.id === s) ? s : (list[0]?.id ?? null)));
  }, [year.id]);

  useEffect(() => {
    load().catch((e) => toast(e.message, "error"));
  }, [load]);

  useEffect(() => {
    if (selected === null) return setDraft(null);
    let live = true;
    api.draft(selected).then((d) => live && setDraft(d), (e) => toast(e.message, "error"));
    return () => {
      live = false;
    };
  }, [selected, year]);

  // Progress of the generation: polled while it runs (also one started before this view).
  useEffect(() => {
    let live = true;
    let timer: number | undefined;
    const tick = async () => {
      try {
        const j = await api.generateStatus();
        if (!live) return;
        setJob(j);
        if (wasRunning.current && !j.running && j.year === year.id) {
          wasRunning.current = false;
          if (j.error) toast(tx(j.error), "error");
          else if (j.cancelled) toast(j.made === 1 ? t("Generazione fermata: 1 bozza salvata.") : t("Generazione fermata: {n} bozze salvate.", { n: j.made }));
          else toast(j.made === 1 ? t("1 bozza pronta.") : t("{n} bozze pronte.", { n: j.made }));
          await load();
          onChanged();
        }
        if (j.running) wasRunning.current = true;
        timer = window.setTimeout(tick, j.running ? 400 : 1500);
      } catch {
        timer = window.setTimeout(tick, 1500);
      }
    };
    tick();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [year.id, load, onChanged]);

  const start = async () => {
    try {
      localStorage.setItem(PREFS, JSON.stringify(prefs));
    } catch {
      /* not persisted */
    }
    try {
      await api.generateStart(year.id, prefs.count, prefs.seconds, keep && !!year.final);
      wasRunning.current = true;
      setJob(await api.generateStatus());
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const choose = async (id: number) => {
    if (year.final && !(await ask(t("Questa bozza sostituisce l'orario definitivo attuale. Continuare?"), { title: t("Scegli come definitivo"), kind: "warning", okLabel: t("Sostituisci"), cancelLabel: t("Annulla") }))) return;
    try {
      await api.draftChoose(id);
      toast(t("Bozza scelta come orario definitivo."));
      onChanged();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const remove = async (id: number) => {
    if (!(await ask(t("Eliminare questa bozza?"), { title: t("Elimina bozza"), kind: "warning", okLabel: t("Elimina"), cancelLabel: t("Annulla") }))) return;
    try {
      await api.draftDelete(id);
      await load();
      onChanged();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const running = job?.running && job.year === year.id;
  const otherRunning = job?.running && job.year !== year.id;
  const blockingIssues = year.issues.filter((i) => i.blocking);
  const rank = (id: number) => drafts.findIndex((d) => d.id === id) + 1;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <section className="card flex flex-wrap items-end gap-3 p-4">
        <div>
          <label className="label" htmlFor="g-count">
            {t("Quante bozze")}
          </label>
          <select id="g-count" className="field w-28" value={prefs.count} disabled={!!running} onChange={(e) => setPrefs({ ...prefs, count: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="g-secs">
            {t("Tempo per bozza")}
          </label>
          <select id="g-secs" className="field w-36" value={prefs.seconds} disabled={!!running} onChange={(e) => setPrefs({ ...prefs, seconds: Number(e.target.value) })}>
            {SECONDS.map((s) => (
              <option key={s} value={s}>
                {s < 60 ? t("{n} secondi", { n: s }) : s === 60 ? t("1 minuto") : t("{n} minuti", { n: s / 60 })}
              </option>
            ))}
          </select>
        </div>
        {running ? (
          <button className="btn btn-danger" onClick={() => api.generateCancel()}>
            <Square className="size-4" /> {t("Ferma")}
          </button>
        ) : (
          <button className="btn btn-primary" disabled={!!otherRunning || blockingIssues.length > 0 || year.lessons === 0} onClick={start}>
            <Wand2 className="size-4" /> {t("Genera bozze")}
          </button>
        )}
        <div className="min-w-64 flex-1 text-sm text-zinc-500">
          {running ? (
            <div data-progress>
              <div className="mb-1 flex items-center gap-2">
                <Loader2 className="size-4 animate-spin text-sky-600" />
                {t("Bozza {n} di {count}…", { n: Math.min(job.done + 1, job.count), count: job.count })} {t("{s} s trascorsi", { s: Math.round(job.elapsedMs / 1000) })}
              </div>
              <div className="h-1.5 overflow-hidden rounded bg-zinc-200 dark:bg-zinc-800">
                <div className="h-full bg-sky-600 transition-all" style={{ width: `${Math.min(100, (job.elapsedMs / 10 / (job.count * job.seconds)) | 0)}%` }} />
              </div>
            </div>
          ) : otherRunning ? (
            t("È in corso una generazione per un altro anno scolastico.")
          ) : year.lessons === 0 ? (
            t("Non ci sono lezioni da mettere in orario in questo anno scolastico.")
          ) : blockingIssues.length ? (
            t("Prima correggi i dati: vedi la scheda Dati.")
          ) : (
            <>
              {t("Ogni bozza è diversa dalle altre. Più tempo dà bozze migliori.")}{" "}
              {info?.engine === "pumpkin" && <span className="text-amber-700 dark:text-amber-400">{t("Motore di riserva in uso: le bozze saranno peggiori.")}</span>}
            </>
          )}
        </div>
              {year.final && (
          <div className="basis-full border-t border-zinc-200 pt-3 text-sm dark:border-zinc-800" data-keep>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={keep} disabled={!!running} onChange={(e) => setKeep(e.target.checked)} />
              {t("Parti dall'orario definitivo e cambia il meno possibile (cambi durante l'anno)")}
            </label>
            {keep && <p className="mt-1 pl-6 text-zinc-500">{t("Le lezioni si spostano solo se serve (una regola nuova, una lezione nuova), il meno possibile.")}</p>}
          </div>
        )}
</section>

      {drafts.length === 0 ? (
        <p className="text-zinc-500">{t("Nessuna bozza per ora.")}</p>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[260px_1fr] gap-4">
          <ul className="min-h-0 space-y-2 overflow-auto" aria-label={t("Bozze")}>
            {drafts.map((d, i) => (
              <li key={d.id}>
                <button
                  className={`card w-full p-3 text-left ${d.id === selected ? "border-sky-500 ring-1 ring-sky-500 ring-inset dark:border-sky-500" : "hover:border-zinc-300 dark:hover:border-zinc-700"}`}
                  onClick={() => setSelected(d.id)}
                  aria-current={d.id === selected}
                  data-draft={i + 1}
                  data-draft-id={d.id}
                >
                  <div className="mb-1 flex items-center justify-between font-semibold">
                    {t("Bozza {n}", { n: i + 1 })}
                    {year.final?.draft === d.id && <span className="badge bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300">{t("Definitivo")}</span>}
                  </div>
                  <CountBadges counts={d.counts} />
                  <div className="mt-1 text-xs text-zinc-500">
                    {when(d.created)} · {t("punteggio {score}", { score: d.counts.score })}
                  </div>
                </button>
              </li>
            ))}
          </ul>
          {draft && draft.id === selected && (
            <section className="flex min-h-0 flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold">{t("Bozza {n}", { n: rank(draft.id) })}</h2>
                <CountBadges counts={draft.counts} />
                <div className="flex-1" />
                {drafts.length > 1 && (
                  <button className="btn" onClick={() => setComparing(true)}>
                    <GitCompare className="size-4" /> {t("Confronta")}
                  </button>
                )}
                {draft.counts.blocking + draft.counts.serious > 0 && (
                  <button className="btn" onClick={() => setHelp(true)}>
                    <LifeBuoy className="size-4" /> {t("Risolvi gli avvisi")}
                  </button>
                )}
                <button className="btn btn-primary" disabled={year.final?.draft === draft.id} onClick={() => choose(draft.id)}>
                  <Check className="size-4" /> {year.final?.draft === draft.id ? t("È l'orario definitivo") : t("Scegli come definitivo")}
                </button>
                <button className="btn btn-danger" title={t("Elimina bozza")} onClick={() => remove(draft.id)}>
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="flex border-b border-zinc-200 dark:border-zinc-800">
                <button className={`tab ${tab === "timetable" ? "tab-on" : ""}`} onClick={() => setTab("timetable")}>
                  {t("Orario")}
                </button>
                <button className={`tab ${tab === "warnings" ? "tab-on" : ""}`} onClick={() => setTab("warnings")}>
                  {t("Tutti gli avvisi ({n})", { n: draft.report.violations.length })}
                </button>
              </div>
              {tab === "timetable" ? (
                <TimetablePane problem={year.problem} timetable={draft.timetable} report={draft.report} school={school} year={year.name} status={t("Bozza {n}", { n: rank(draft.id) })} />
              ) : (
                <div className="min-h-0 overflow-auto">
                  <Warnings violations={draft.report.violations} />
                </div>
              )}
            </section>
          )}
        </div>
      )}
      {!drafts.length && !running && year.lessons > 0 && !blockingIssues.length && (
        <p className="flex items-center gap-2 text-sm text-zinc-500">
          <Play className="size-4" /> {t("Premi «Genera bozze» per cominciare.")}
        </p>
      )}
      {comparing && draft && <CompareDialog drafts={drafts} first={draft.id} onClose={() => setComparing(false)} />}
      {help && draft && (
        <WarningsHelp
          year={year}
          draft={draft.id}
          onClose={() => setHelp(false)}
          onApplied={async () => {
            setHelp(false);
            await load();
            onChanged();
          }}
        />
      )}
    </div>
  );
}
