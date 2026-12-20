// No institute open: create one, open one, restore a backup, or try the sample or demo school.
import { open, save } from "@tauri-apps/plugin-dialog";
import { ArchiveRestore, BellRing, FilePlus2, FlaskConical, FolderOpen, Presentation, X } from "lucide-react";
import { useState } from "react";
import { t } from "../../i18n";
import { api, type BackupInfo, type School } from "../../lib/api";
import { when } from "../drafts/Drafts";
import { Modal } from "../../lib/Modal";
import { forgetRecent, readRecent } from "../../lib/recent";
import { toast } from "../../lib/toast";

export const EXT = "cmpn";
export const BACKUP_EXT = "cmpn-backup";
// Files made by Campanella 0.1 (same content, longer names): still opened.
const OLD_EXT = "campanella";
const OLD_BACKUP_EXT = "campanella-backup";

export function Welcome({ onOpen, onGuide }: { onOpen: (s: School) => void; onGuide: () => void }) {
  const [recent, setRecent] = useState(readRecent);
  const [asking, setAsking] = useState<null | "new">(null);
  const [name, setName] = useState("");
  const [restoring, setRestoring] = useState<{ path: string; info: BackupInfo } | null>(null);

  const create = async (sample: false | "comprensivo" | "demo", schoolName: string) => {
    const title = sample === "demo" ? t("Dove salvare la demo") : sample ? t("Dove salvare la scuola di esempio") : t("Dove salvare il nuovo istituto");
    const file = sample === "demo" ? t("demo-secondaria") : sample ? t("scuola-di-esempio") : schoolName.trim() || t("istituto");
    const path = await save({ title, defaultPath: `${file}.${EXT}`, filters: [{ name: "Campanella", extensions: [EXT] }] });
    if (!path) return;
    try {
      onOpen(sample ? await api.schoolNewSample(path, schoolName, sample) : await api.schoolNew(path, schoolName));
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const pickBackup = async () => {
    const p = await open({ title: t("Scegli il backup da ripristinare"), multiple: false, directory: false, filters: [{ name: t("Backup di Campanella"), extensions: [BACKUP_EXT, OLD_BACKUP_EXT, "json"] }] });
    if (!p || Array.isArray(p)) return;
    try {
      setRestoring({ path: p, info: await api.backupRead(p) });
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const restore = async () => {
    if (!restoring) return;
    const path = await save({ title: t("Dove salvare l'istituto ripristinato"), defaultPath: `${restoring.info.name}.${EXT}`, filters: [{ name: "Campanella", extensions: [EXT] }] });
    if (!path) return;
    try {
      const s = await api.backupRestore(restoring.path, path);
      setRestoring(null);
      toast(t("Istituto ripristinato dal backup."));
      onOpen(s);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const openFile = async (path?: string) => {
    const p = path ?? (await open({ title: t("Apri un istituto"), multiple: false, directory: false, filters: [{ name: "Campanella", extensions: [EXT, OLD_EXT] }] }));
    if (!p || Array.isArray(p)) return;
    try {
      onOpen(await api.schoolOpen(p));
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  return (
    <div className="flex h-full items-center justify-center p-8">
      <div className="w-full max-w-xl">
        <div className="mb-8 flex items-center gap-3">
          <BellRing className="size-10 text-sky-600" />
          <div>
            <h1 className="text-2xl font-semibold">{t("Benvenuto in Campanella")}</h1>
            <p className="text-zinc-500">{t("L'orario settimanale dei docenti, per scuole e istituti comprensivi.")}</p>
          </div>
        </div>
        <div className="grid gap-3">
          <button className="card flex items-center gap-3 p-4 text-left hover:border-sky-400" onClick={() => (setName(""), setAsking("new"))}>
            <FilePlus2 className="size-6 text-sky-600" />
            <span>
              <span className="block font-medium">{t("Nuovo istituto")}</span>
              <span className="text-sm text-zinc-500">{t("Un file per istituto, dove vuoi tu: è anche la copia di sicurezza.")}</span>
            </span>
          </button>
          <button className="card flex items-center gap-3 p-4 text-left hover:border-sky-400" onClick={() => openFile()}>
            <FolderOpen className="size-6 text-sky-600" />
            <span>
              <span className="block font-medium">{t("Apri istituto…")}</span>
              <span className="text-sm text-zinc-500">{t("Un file .cmpn creato prima.")}</span>
            </span>
          </button>
          <button className="card flex items-center gap-3 p-4 text-left hover:border-sky-400" onClick={pickBackup}>
            <ArchiveRestore className="size-6 text-sky-600" />
            <span>
              <span className="block font-medium">{t("Ripristina da un backup…")}</span>
              <span className="text-sm text-zinc-500">{t("Un file .cmpn-backup: tutto l'istituto, con anni, bozze e orari.")}</span>
            </span>
          </button>
          <div className="grid grid-cols-2 gap-3">
            <button className="card flex items-center gap-3 p-4 text-left hover:border-sky-400" onClick={() => create("comprensivo", t("Istituto comprensivo di esempio"))}>
              <FlaskConical className="size-6 shrink-0 text-sky-600" />
              <span>
                <span className="block font-medium">{t("Prova con la scuola di esempio")}</span>
                <span className="text-sm text-zinc-500">{t("Un comprensivo inventato con tre ordini di scuola e plessi in due paesi.")}</span>
              </span>
            </button>
            <button className="card flex items-center gap-3 p-4 text-left hover:border-sky-400" onClick={() => create("demo", t("Istituto comprensivo di Valfiorita (demo)"))}>
              <Presentation className="size-6 shrink-0 text-sky-600" />
              <span>
                <span className="block font-medium">{t("Demo per i docenti")}</span>
                <span className="text-sm text-zinc-500">{t("Due plessi di secondaria di primo grado, 27 docenti inventati e qualche caso limite; bozze già pronte.")}</span>
              </span>
            </button>
          </div>
        </div>
        {recent.length > 0 && (
          <div className="mt-8">
            <h2 className="mb-2 text-sm font-medium text-zinc-500">{t("Aperti di recente")}</h2>
            <ul className="space-y-1" aria-label={t("Aperti di recente")}>
              {recent.map((r) => (
                <li key={r.path} className="group flex items-center gap-2">
                  <button className="min-w-0 flex-1 rounded-md px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900" onClick={() => openFile(r.path)}>
                    <span className="block font-medium">{r.name}</span>
                    <span className="block truncate text-xs text-zinc-500">{r.path}</span>
                  </button>
                  <button className="rounded p-1 text-zinc-400 opacity-0 group-hover:opacity-100 hover:text-zinc-700" title={t("Togli dall'elenco")} onClick={() => setRecent(forgetRecent(r.path))}>
                    <X className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-8 text-sm text-zinc-500">
          {t("Prima volta?")}{" "}
          <button className="text-sky-700 underline dark:text-sky-400" onClick={onGuide}>
            {t("Leggi la guida")}
          </button>
        </p>
      </div>
      {restoring && (
        <Modal
          title={t("Ripristina da un backup")}
          onClose={() => setRestoring(null)}
          footer={
            <>
              <button className="btn" onClick={() => setRestoring(null)}>
                {t("Annulla")}
              </button>
              <button className="btn btn-primary" onClick={restore}>
                {t("Ripristina")}
              </button>
            </>
          }
        >
          <div data-backup-info>
            <p className="font-medium">{restoring.info.name}</p>
            <p className="mb-3 text-sm text-zinc-500">{t("Backup del {date}", { date: when(restoring.info.created) })}</p>
            <ul className="space-y-1 text-sm">
              {restoring.info.years.map((y) => (
                <li key={y.name}>
                  <span className="font-medium">{y.name}</span>: {t("{n} bozze", { n: y.drafts })}
                  {y.hasFinal ? ` · ${t("orario definitivo")}` : ""}
                  {y.versions ? ` · ${t("{n} versioni precedenti", { n: y.versions })}` : ""}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-zinc-500">{t("Poi scegli dove salvare l'istituto ripristinato. Se scegli un file che esiste, viene sostituito.")}</p>
          </div>
        </Modal>
      )}
      {asking === "new" && (
        <Modal
          title={t("Nuovo istituto")}
          onClose={() => setAsking(null)}
          footer={
            <>
              <button className="btn" onClick={() => setAsking(null)}>
                {t("Annulla")}
              </button>
              <button
                className="btn btn-primary"
                disabled={!name.trim()}
                onClick={() => {
                  setAsking(null);
                  create(false, name);
                }}
              >
                {t("Avanti")}
              </button>
            </>
          }
        >
          <label className="label" htmlFor="school-name">
            {t("Nome dell'istituto")}
          </label>
          <input id="school-name" className="field" autoFocus placeholder={t("Istituto comprensivo «G. Rodari»")} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && name.trim() && (setAsking(null), create(false, name))} />
          <p className="mt-2 text-sm text-zinc-500">{t("Poi scegli dove salvare il file dell'istituto.")}</p>
        </Modal>
      )}
    </div>
  );
}
