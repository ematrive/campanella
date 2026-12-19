import { ask } from "@tauri-apps/plugin-dialog";
import { BellRing, BookOpen, CalendarPlus, LogOut, Pencil, Settings as SettingsIcon, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { DataView } from "./features/year/DataView";
import { Drafts } from "./features/drafts/Drafts";
import { Guide } from "./features/help/Guide";
import { SettingsDialog } from "./features/settings/SettingsDialog";
import { TimetablePane } from "./features/timetable/TimetablePane";
import { CountBadges } from "./features/timetable/Warnings";
import { Welcome } from "./features/welcome/Welcome";
import { t } from "./i18n";
import { api, type Info, type School, type Year } from "./lib/api";
import { Modal } from "./lib/Modal";
import { readRecent, rememberRecent } from "./lib/recent";
import { Toasts, toast } from "./lib/toast";
import { checkForUpdate } from "./lib/update";

type Tab = "data" | "drafts" | "final";
const LAST_YEAR = "campanella:year";

/** "2026/27" → "2027/28"; anything else → "". */
export function nextYearName(name: string | undefined): string {
  const m = name?.match(/^(\d{4})\/(\d{2})/);
  if (!m) return "";
  const y = Number(m[1]) + 1;
  return `${y}/${String((y + 1) % 100).padStart(2, "0")}`;
}

export default function App() {
  const [info, setInfo] = useState<Info | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [ready, setReady] = useState(false);
  const [yearId, setYearId] = useState<number | null>(null);
  const [year, setYear] = useState<Year | null>(null);
  const [tab, setTab] = useState<Tab>("data");
  const [guide, setGuide] = useState(false);
  const [settings, setSettings] = useState(false);
  const [yearDialog, setYearDialog] = useState<null | { mode: "new" | "rename"; name: string; copyFrom: number | null }>(null);

  const opened = useCallback((s: School) => {
    setSchool(s);
    rememberRecent({ path: s.path, name: s.name });
    let last: number | null = null;
    try {
      last = Number(JSON.parse(localStorage.getItem(LAST_YEAR) ?? "{}")[s.path]) || null;
    } catch {
      /* none */
    }
    const id = s.years.find((y) => y.id === last)?.id ?? s.years[0]?.id ?? null;
    setYearId(id);
    setTab(s.years.find((y) => y.id === id)?.hasFinal ? "final" : "data");
  }, []);

  // At startup: the institute still open in the backend (window reloaded), or the last one.
  useEffect(() => {
    (async () => {
      api.info().then(setInfo, () => {});
      try {
        const s = await api.school();
        if (s) opened(s);
        else {
          const last = readRecent()[0];
          if (last) await api.schoolOpen(last.path).then(opened, () => {});
        }
      } finally {
        setReady(true);
      }
    })();
    checkForUpdate();
  }, [opened]);

  const loadYear = useCallback(async () => {
    if (yearId === null) return setYear(null);
    try {
      setYear(await api.year(yearId));
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }, [yearId]);
  useEffect(() => {
    loadYear();
  }, [loadYear]);
  useEffect(() => {
    if (!school || yearId === null) return;
    try {
      const all = JSON.parse(localStorage.getItem(LAST_YEAR) ?? "{}");
      localStorage.setItem(LAST_YEAR, JSON.stringify({ ...all, [school.path]: yearId }));
    } catch {
      /* not persisted */
    }
  }, [school, yearId]);

  const refresh = useCallback(async () => {
    const s = await api.school();
    setSchool(s);
    await loadYear();
  }, [loadYear]);

  const close = async () => {
    try {
      await api.schoolClose();
      setSchool(null);
      setYear(null);
      setYearId(null);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const saveYear = async () => {
    if (!yearDialog) return;
    try {
      if (yearDialog.mode === "new") {
        const r = await api.yearNew(yearDialog.name, yearDialog.copyFrom);
        setSchool(r.school);
        setYearId(r.id);
        setTab("data");
      } else if (yearId !== null) {
        setSchool(await api.yearRename(yearId, yearDialog.name));
        await loadYear();
      }
      setYearDialog(null);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const deleteYear = async () => {
    if (!year || !(await ask(t("Eliminare l'anno scolastico {name} con le sue bozze e il suo orario? Non si può annullare.", { name: year.name }), { title: t("Elimina anno scolastico"), kind: "warning", okLabel: t("Elimina"), cancelLabel: t("Annulla") }))) return;
    try {
      const s = await api.yearDelete(year.id);
      setSchool(s);
      setYearId(s.years[0]?.id ?? null);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const clearFinal = async () => {
    if (!year || !(await ask(t("Togliere l'orario definitivo? La bozza da cui viene resta tra le bozze."), { title: t("Orario definitivo"), kind: "warning", okLabel: t("Togli"), cancelLabel: t("Annulla") }))) return;
    try {
      setSchool(await api.finalClear(year.id));
      await loadYear();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const overlays = (
    <>
      {guide && <Guide onClose={() => setGuide(false)} />}
      {settings && <SettingsDialog info={info} onClose={() => setSettings(false)} />}
      <Toasts />
    </>
  );

  if (!ready) return null;
  if (!school)
    return (
      <>
        <Welcome onOpen={opened} onGuide={() => setGuide(true)} />
        <div className="fixed top-3 right-3 flex gap-1">
          <button className="btn btn-sm" onClick={() => setSettings(true)} title={t("Impostazioni")}>
            <SettingsIcon className="size-4" />
          </button>
        </div>
        {overlays}
      </>
    );

  const row = school.years.find((y) => y.id === yearId);
  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-zinc-200 bg-white px-4 py-2 dark:border-zinc-800 dark:bg-zinc-900">
        <BellRing className="size-5 text-sky-600" />
        <div className="min-w-0">
          <div className="truncate font-semibold" data-school-name>
            {school.name}
          </div>
          <div className="truncate text-xs text-zinc-500">{school.path}</div>
        </div>
        <div className="flex-1" />
        {school.years.length > 0 && (
          <select className="field w-40" aria-label={t("Anno scolastico")} value={yearId ?? ""} onChange={(e) => setYearId(Number(e.target.value))}>
            {school.years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
              </option>
            ))}
          </select>
        )}
        {year && (
          <>
            <button className="btn btn-sm" title={t("Rinomina anno scolastico")} onClick={() => setYearDialog({ mode: "rename", name: year.name, copyFrom: null })}>
              <Pencil className="size-4" />
            </button>
            <button className="btn btn-sm" title={t("Elimina anno scolastico")} onClick={deleteYear}>
              <Trash2 className="size-4" />
            </button>
          </>
        )}
        <button className="btn" onClick={() => setYearDialog({ mode: "new", name: nextYearName(school.years[0]?.name), copyFrom: school.years[0]?.id ?? null })}>
          <CalendarPlus className="size-4" /> {t("Nuovo anno")}
        </button>
        <div className="mx-1 h-6 w-px bg-zinc-200 dark:bg-zinc-800" />
        <button className="btn btn-sm" title={t("Guida")} onClick={() => setGuide(true)}>
          <BookOpen className="size-4" />
        </button>
        <button className="btn btn-sm" title={t("Impostazioni")} onClick={() => setSettings(true)}>
          <SettingsIcon className="size-4" />
        </button>
        <button className="btn btn-sm" title={t("Chiudi istituto")} onClick={close}>
          <LogOut className="size-4" />
        </button>
      </header>

      {!year ? (
        <div className="flex flex-1 items-center justify-center p-8 text-center text-zinc-500">
          <div>
            <p className="mb-3">{t("Nessun anno scolastico in questo istituto.")}</p>
            <button className="btn btn-primary" onClick={() => setYearDialog({ mode: "new", name: "", copyFrom: null })}>
              <CalendarPlus className="size-4" /> {t("Nuovo anno")}
            </button>
          </div>
        </div>
      ) : (
        <main className="flex min-h-0 flex-1 flex-col px-4 pt-2">
          <nav className="mb-4 flex border-b border-zinc-200 dark:border-zinc-800">
            <button className={`tab ${tab === "data" ? "tab-on" : ""}`} onClick={() => setTab("data")}>
              {t("Dati")}
            </button>
            <button className={`tab ${tab === "drafts" ? "tab-on" : ""}`} onClick={() => setTab("drafts")}>
              {t("Bozze")} {row && row.drafts > 0 && <span className="text-xs text-zinc-400">({row.drafts})</span>}
            </button>
            <button className={`tab ${tab === "final" ? "tab-on" : ""}`} onClick={() => setTab("final")}>
              {t("Orario definitivo")}
            </button>
          </nav>
          <div className="flex min-h-0 flex-1 flex-col pb-4">
            {tab === "data" && <DataView year={year} />}
            {tab === "drafts" && <Drafts year={year} school={school.name} info={info} onChanged={refresh} />}
            {tab === "final" &&
              (year.final ? (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold">{t("Orario definitivo {name}", { name: year.name })}</h2>
                    <CountBadges counts={year.final.counts} />
                    <div className="flex-1" />
                    <button className="btn btn-sm" onClick={clearFinal}>
                      {t("Togli definitivo")}
                    </button>
                  </div>
                  <TimetablePane problem={year.problem} timetable={year.final.timetable} report={year.final.report} school={school.name} year={year.name} status={t("Orario definitivo")} />
                </div>
              ) : (
                <div className="py-10 text-center text-zinc-500">
                  <p className="mb-3">{t("Non c'è ancora un orario definitivo: genera le bozze e scegline una.")}</p>
                  <button className="btn btn-primary" onClick={() => setTab("drafts")}>
                    {t("Vai alle bozze")}
                  </button>
                </div>
              ))}
          </div>
        </main>
      )}

      {yearDialog && (
        <Modal
          title={yearDialog.mode === "new" ? t("Nuovo anno scolastico") : t("Rinomina anno scolastico")}
          onClose={() => setYearDialog(null)}
          footer={
            <>
              <button className="btn" onClick={() => setYearDialog(null)}>
                {t("Annulla")}
              </button>
              <button className="btn btn-primary" disabled={!yearDialog.name.trim()} onClick={saveYear}>
                {yearDialog.mode === "new" ? t("Crea") : t("Salva")}
              </button>
            </>
          }
        >
          <label className="label" htmlFor="year-name">
            {t("Nome")}
          </label>
          <input id="year-name" className="field" autoFocus placeholder="2027/28" value={yearDialog.name} onChange={(e) => setYearDialog({ ...yearDialog, name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && yearDialog.name.trim() && saveYear()} />
          {yearDialog.mode === "new" && (
            <>
              <label className="label mt-4" htmlFor="year-copy">
                {t("Dati di partenza")}
              </label>
              <select id="year-copy" className="field" value={yearDialog.copyFrom ?? ""} onChange={(e) => setYearDialog({ ...yearDialog, copyFrom: e.target.value ? Number(e.target.value) : null })}>
                <option value="">{t("Anno vuoto")}</option>
                {school.years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {t("Copia dei dati del {name}", { name: y.name })}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-sm text-zinc-500">{t("Si copiano plessi, docenti, classi, materie e regole; bozze e orario no.")}</p>
            </>
          )}
        </Modal>
      )}
      {overlays}
    </div>
  );
}
