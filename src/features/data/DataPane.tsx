// The data of a school year, one section at a time: summary (with what to check), plessi,
// teachers, classes, subjects, rules, spaces. Every change is saved at once.
import { useState } from "react";
import { t } from "../../i18n";
import { api, type Problem, type Year } from "../../lib/api";
import { toast } from "../../lib/toast";
import { DataView } from "../year/DataView";
import { ClassesEditor } from "./ClassesEditor";
import { RulesEditor } from "./RulesEditor";
import { SitesEditor } from "./SitesEditor";
import { SpacesEditor } from "./SpacesEditor";
import { SubjectsEditor } from "./SubjectsEditor";
import { TeachersEditor } from "./TeachersEditor";

export type Part = "summary" | "sites" | "teachers" | "classes" | "subjects" | "rules" | "spaces";
const LAST = "campanella:data-part";

export function DataPane({ year, reload }: { year: Year; reload: () => Promise<void> }) {
  const [part, setPartState] = useState<Part>(() => (localStorage.getItem(LAST) as Part) || "summary");
  const [classId, setClassId] = useState<string | null>(null);
  const setPart = (x: Part) => {
    setPartState(x);
    try {
      localStorage.setItem(LAST, x);
    } catch {
      /* not persisted */
    }
  };
  const p = year.problem;
  const save = async (next: Problem) => {
    try {
      await api.yearSave(year.id, next);
      await reload();
    } catch (e) {
      toast((e as Error).message, "error");
      throw e;
    }
  };
  // Errors are already shown: the editors only need to know it did not work.
  const quiet = (next: Problem) => save(next).catch(() => {});
  const blocking = year.issues.filter((i) => i.blocking).length;
  const parts: { id: Part; name: string; n?: number }[] = [
    { id: "summary", name: t("Riepilogo") },
    { id: "sites", name: t("Plessi"), n: p.sites.length },
    { id: "teachers", name: t("Docenti"), n: p.teachers.length },
    { id: "classes", name: t("Classi"), n: p.classes.length },
    { id: "subjects", name: t("Materie e ore"), n: p.activities.length },
    { id: "rules", name: t("Regole"), n: p.constraints.length },
    { id: "spaces", name: t("Spazi e spostamenti") },
  ];
  return (
    <div className="flex min-h-0 flex-1 gap-6">
      <nav className="w-48 shrink-0 space-y-0.5" aria-label={t("Sezioni dei dati")}>
        {parts.map((x) => (
          <button key={x.id} data-part={x.id} className={`flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-left ${part === x.id ? "bg-sky-100 font-medium text-sky-800 dark:bg-sky-950 dark:text-sky-300" : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"}`} onClick={() => setPart(x.id)}>
            <span className="flex-1">{x.name}</span>
            {x.id === "summary" && year.issues.length > 0 && <span className={`badge ${blocking ? "sev-blocking" : "sev-serious"}`}>{year.issues.length}</span>}
            {x.n !== undefined && <span className="text-xs text-zinc-400">{x.n}</span>}
          </button>
        ))}
      </nav>
      <div className="min-h-0 min-w-0 flex-1 overflow-auto pr-1 pb-8">
        {part === "summary" && <DataView year={year} onGo={setPart} />}
        {part === "sites" && <SitesEditor problem={p} save={quiet} />}
        {part === "teachers" && <TeachersEditor year={year} save={quiet} reload={reload} />}
        {part === "classes" && (
          <ClassesEditor
            problem={p}
            save={quiet}
            onSubjects={(id) => {
              setClassId(id);
              setPart("subjects");
            }}
          />
        )}
        {part === "subjects" && <SubjectsEditor problem={p} save={quiet} classId={classId} setClassId={setClassId} />}
        {part === "rules" && <RulesEditor year={year} save={quiet} />}
        {part === "spaces" && <SpacesEditor problem={p} save={quiet} />}
      </div>
    </div>
  );
}
