// No institute open: create one, open one, or try the sample school.
import { open, save } from "@tauri-apps/plugin-dialog";
import { BellRing, FilePlus2, FlaskConical, FolderOpen, X } from "lucide-react";
import { useState } from "react";
import { t } from "../../i18n";
import { api, type School } from "../../lib/api";
import { Modal } from "../../lib/Modal";
import { forgetRecent, readRecent } from "../../lib/recent";
import { toast } from "../../lib/toast";

export const EXT = "campanella";

export function Welcome({ onOpen, onGuide }: { onOpen: (s: School) => void; onGuide: () => void }) {
  const [recent, setRecent] = useState(readRecent);
  const [asking, setAsking] = useState<null | "new" | "sample">(null);
  const [name, setName] = useState("");

  const create = async (sample: boolean, schoolName: string) => {
    const path = await save({ title: sample ? t("Dove salvare la scuola di esempio") : t("Dove salvare il nuovo istituto"), defaultPath: `${sample ? t("scuola-di-esempio") : schoolName.trim() || t("istituto")}.${EXT}`, filters: [{ name: "Campanella", extensions: [EXT] }] });
    if (!path) return;
    try {
      onOpen(await api.schoolNew(path, schoolName, sample));
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const openFile = async (path?: string) => {
    const p = path ?? (await open({ title: t("Apri un istituto"), multiple: false, directory: false, filters: [{ name: "Campanella", extensions: [EXT] }] }));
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
              <span className="text-sm text-zinc-500">{t("Un file .campanella creato prima.")}</span>
            </span>
          </button>
          <button className="card flex items-center gap-3 p-4 text-left hover:border-sky-400" onClick={() => create(true, t("Istituto comprensivo di esempio"))}>
            <FlaskConical className="size-6 text-sky-600" />
            <span>
              <span className="block font-medium">{t("Prova con la scuola di esempio")}</span>
              <span className="text-sm text-zinc-500">{t("Un comprensivo inventato con tre ordini di scuola e plessi in due paesi.")}</span>
            </span>
          </button>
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
