// The final timetable of a year: seen, printed, edited by hand (with undo), and its history:
// the versions kept before each mid-year change, which can be seen, printed or restored.
import { ask } from "@tauri-apps/plugin-dialog";
import { ArrowLeft, History, LifeBuoy, Pencil, RotateCcw, Save, Trash2, Undo2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { t } from "../../i18n";
import { api, type Timetable, type Version, type VersionRow, type Year } from "../../lib/api";
import { Modal } from "../../lib/Modal";
import { toast } from "../../lib/toast";
import { when } from "../drafts/Drafts";
import { TimetablePane } from "../timetable/TimetablePane";
import { CountBadges } from "../timetable/Warnings";
import { WarningsHelp } from "../warnings/WarningsHelp";
import { useOpenRequest } from "../../lib/pageContext";

export function FinalPane({ year, school, onChanged, onClear, onDrafts }: { year: Year; school: string; onChanged: () => Promise<void>; onClear: () => void; onDrafts: () => void }) {
  const [editing, setEditing] = useState(false);
  const [undo, setUndo] = useState<Timetable[]>([]);
  const [history, setHistory] = useState<VersionRow[] | null>(null);
  const [viewing, setViewing] = useState<Version | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  useOpenRequest("remedies", useCallback(() => setHelp(true), []), !!year.final);
  const fin = year.final;

  useEffect(() => {
    setUndo([]);
    setViewing(null);
  }, [year.id]);

  const save = async (next: Timetable) => {
    if (!fin) return;
    try {
      await api.finalSave(year.id, next);
      setUndo((u) => [...u.slice(-49), fin.timetable]);
      await onChanged();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const back = async () => {
    const prev = undo[undo.length - 1];
    if (!prev) return;
    try {
      await api.finalSave(year.id, prev);
      await onChanged();
      setUndo(undo.slice(0, -1));
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const openHistory = async () => {
    try {
      setHistory(await api.versions(year.id));
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const keep = async () => {
    if (naming === null) return;
    try {
      await api.versionSave(year.id, naming);
      setNaming(null);
      toast(t("Versione salvata nello storico."));
      await onChanged();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const restore = async (v: VersionRow) => {
    if (!(await ask(t("Tornare alla versione del {date}? Tornano anche i dati di allora (docenti, materie, regole); l'orario di adesso resta nello storico.", { date: when(v.created) }), { title: t("Ripristina versione"), kind: "warning", okLabel: t("Ripristina"), cancelLabel: t("Annulla") }))) return;
    try {
      await api.versionRestore(v.id);
      setHistory(null);
      setViewing(null);
      setUndo([]);
      toast(t("Versione ripristinata."));
      await onChanged();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const remove = async (v: VersionRow) => {
    if (!(await ask(t("Eliminare dallo storico la versione del {date}?", { date: when(v.created) }), { title: t("Elimina versione"), kind: "warning", okLabel: t("Elimina"), cancelLabel: t("Annulla") }))) return;
    try {
      await api.versionDelete(v.id);
      setHistory(await api.versions(year.id));
      await onChanged();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  if (viewing)
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3" data-version-view>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn" onClick={() => setViewing(null)}>
            <ArrowLeft className="size-4" /> {t("Torna all'orario attuale")}
          </button>
          <h2 className="text-lg font-semibold">{t("Versione del {date}", { date: when(viewing.created) })}</h2>
          <CountBadges counts={viewing.counts} />
          <span className="text-sm text-zinc-500">{viewing.note}</span>
          <div className="flex-1" />
          <button className="btn" onClick={() => restore(viewing)}>
            <RotateCcw className="size-4" /> {t("Ripristina")}
          </button>
        </div>
        <TimetablePane problem={viewing.problem} timetable={viewing.timetable} report={viewing.report} school={school} year={year.name} status={t("Versione del {date}", { date: when(viewing.created) })} />
      </div>
    );

  const row = (n: number) => (n === 1 ? t("Storico (1 versione)") : t("Storico ({n} versioni)", { n }));
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {fin ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">{t("Orario definitivo {name}", { name: year.name })}</h2>
            <CountBadges counts={fin.counts} />
            <div className="flex-1" />
            {fin.counts.blocking + fin.counts.serious > 0 && !editing && (
              <button className="btn" onClick={() => setHelp(true)}>
                <LifeBuoy className="size-4" /> {t("Risolvi gli avvisi")}
              </button>
            )}
            {editing && (
              <button className="btn" disabled={!undo.length} onClick={back} title={t("Annulla l'ultima modifica")}>
                <Undo2 className="size-4" /> {t("Annulla modifica")}
              </button>
            )}
            <button className={`btn ${editing ? "btn-primary" : ""}`} onClick={() => setEditing(!editing)} aria-pressed={editing}>
              <Pencil className="size-4" /> {editing ? t("Fine modifiche") : t("Modifica a mano")}
            </button>
            <button className="btn" onClick={() => setNaming("")}>
              <Save className="size-4" /> {t("Salva versione")}
            </button>
            <button className="btn" onClick={openHistory}>
              <History className="size-4" /> {t("Storico")}
            </button>
            <button className="btn" onClick={onClear}>
              {t("Togli definitivo")}
            </button>
          </div>
          <TimetablePane problem={year.problem} timetable={fin.timetable} report={fin.report} school={school} year={year.name} status={t("Orario definitivo")} editing={editing ? { year: year.id, counts: fin.counts, save } : undefined} />
        </>
      ) : (
        <div className="py-10 text-center text-zinc-500">
          <p className="mb-3">{t("Non c'è ancora un orario definitivo: genera le bozze e scegline una.")}</p>
          <div className="flex justify-center gap-2">
            <button className="btn btn-primary" onClick={onDrafts}>
              {t("Vai alle bozze")}
            </button>
            <button className="btn" onClick={openHistory}>
              <History className="size-4" /> {t("Storico")}
            </button>
          </div>
        </div>
      )}

      {help && (
        <WarningsHelp
          year={year}
          draft={null}
          onClose={() => setHelp(false)}
          onApplied={async () => {
            setHelp(false);
            await onChanged();
            onDrafts();
          }}
        />
      )}

      {naming !== null && (
        <Modal
          title={t("Salva versione")}
          onClose={() => setNaming(null)}
          footer={
            <>
              <button className="btn" onClick={() => setNaming(null)}>
                {t("Annulla")}
              </button>
              <button className="btn btn-primary" onClick={keep}>
                {t("Salva")}
              </button>
            </>
          }
        >
          <label className="label" htmlFor="version-note">
            {t("Nota")}
          </label>
          <input id="version-note" className="field" autoFocus placeholder={t("Per esempio: orario di settembre")} value={naming} onChange={(e) => setNaming(e.target.value)} onKeyDown={(e) => e.key === "Enter" && keep()} />
          <p className="mt-2 text-sm text-zinc-500">{t("Una copia dell'orario di adesso, con i dati di adesso, da rivedere o ristampare più avanti. Le versioni si salvano da sole anche prima di una sostituzione o di una nuova bozza scelta.")}</p>
        </Modal>
      )}

      {history && (
        <Modal wide title={history.length ? row(history.length) : t("Storico")} onClose={() => setHistory(null)}>
          {!history.length ? (
            <p className="text-sm text-zinc-500">{t("Nessuna versione precedente. Ne viene salvata una prima di ogni sostituzione e quando scegli un'altra bozza; oppure con «Salva versione».")}</p>
          ) : (
            <ul className="space-y-2" data-versions>
              {history.map((v) => (
                <li key={v.id} className="flex items-center gap-2 rounded-md border border-zinc-200 p-2 dark:border-zinc-800" data-version>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{when(v.created)}</div>
                    <div className="text-sm text-zinc-500">{v.note || t("Senza nota")}</div>
                  </div>
                  <CountBadges counts={v.counts} />
                  <button
                    className="btn btn-sm"
                    onClick={async () => {
                      try {
                        setViewing(await api.version(v.id));
                        setHistory(null);
                      } catch (e) {
                        toast((e as Error).message, "error");
                      }
                    }}
                  >
                    {t("Vedi")}
                  </button>
                  <button className="btn btn-sm btn-icon" title={t("Ripristina")} onClick={() => restore(v)}>
                    <RotateCcw className="size-4" />
                  </button>
                  <button className="btn btn-sm btn-icon" title={t("Elimina versione")} onClick={() => remove(v)}>
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </div>
  );
}
