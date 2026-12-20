// Summary of a school year: what to check before generating, how much there is, and every
// plesso, teacher, class and rule at a glance (they are edited in their own sections).
import { AlertOctagon, AlertTriangle } from "lucide-react";
import { t } from "../../i18n";
import { tx, type Weight, type Year } from "../../lib/api";
import { hhmm } from "../../lib/grid";
import { dayNames } from "../timetable/WeekTable";

const levelName = (l: string) => (l === "infanzia" ? t("Infanzia") : l === "primaria" ? t("Primaria") : t("Secondaria di primo grado"));
export const weightName = (w: Weight) => (w === "hard" ? t("Obbligatoria") : w === "high" ? t("Importante") : t("Preferenza"));
const weightClass = (w: Weight) => (w === "hard" ? "sev-blocking" : w === "high" ? "sev-serious" : "sev-minor");

type Go = (part: "sites" | "teachers" | "classes" | "subjects" | "rules" | "spaces") => void;

export function DataView({ year, onGo }: { year: Year; onGo: Go }) {
  const p = year.problem;
  const days = dayNames();
  const hours = (lessons: number[]) => lessons.reduce((a, b) => a + b, 0);
  const teacherHours = (id: string) => p.activities.filter((a) => a.teachers.includes(id)).reduce((s, a) => s + hours(a.lessons), 0);
  const teacherSites = (id: string) => {
    const ids = new Set(p.activities.filter((a) => a.teachers.includes(id)).flatMap((a) => a.classes.map((c) => p.classes.find((x) => x.id === c)?.site)));
    return p.sites.filter((s) => ids.has(s.id)).map((s) => s.name);
  };
  const className = (id: string) => p.classes.find((c) => c.id === id)?.name ?? id;
  const teacherName = (id: string) => p.teachers.find((x) => x.id === id)?.name ?? id;
  const classHours = (id: string) => p.activities.filter((a) => a.classes.includes(id) && a.kind !== "support").reduce((s, a) => s + hours(a.lessons), 0);
  const empty = !p.sites.length && !p.teachers.length && !p.classes.length;

  return (
    <div className="min-h-0 flex-1 space-y-6 overflow-auto pb-8">
      {year.issues.length > 0 && (
        <section className="card border-amber-300 p-4 dark:border-amber-800" data-issues>
          <h2 className="mb-2 font-semibold">{t("Dati da controllare")}</h2>
          <ul className="space-y-1 text-sm">
            {year.issues.map((i, k) => (
              <li key={k} className="flex items-start gap-2">
                {i.blocking ? <AlertOctagon className="mt-0.5 size-4 shrink-0 text-red-600" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />}
                {tx(i.text)}
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-sm text-zinc-500">
        {empty
          ? t("Questo anno scolastico è ancora vuoto.")
          : t("{sites} plessi · {teachers} docenti · {classes} classi · {hours} ore settimanali in {lessons} lezioni · {rules} regole", {
              sites: p.sites.length,
              teachers: p.teachers.length,
              classes: p.classes.length,
              hours: year.hours,
              lessons: year.lessons,
              rules: year.rules.length,
            })}
      </p>
      {(empty || !p.activities.length) && (
        <section className="card p-4" data-first-steps>
          <h2 className="mb-2 font-semibold">{t("Da dove cominciare")}</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {(
              [
                ["sites", t("I plessi, con l'orario delle campanelle."), p.sites.length > 0],
                ["teachers", t("I docenti (si può incollare un elenco da un foglio di calcolo)."), p.teachers.length > 0],
                ["classes", t("Le classi di ogni plesso."), p.classes.length > 0],
                ["subjects", t("Per ogni classe le materie, i docenti e le ore."), p.activities.length > 0],
                ["rules", t("Le richieste dei docenti, come regole."), p.constraints.length > 0],
              ] as const
            ).map(([part, text, done]) => (
              <li key={part} className={done ? "text-zinc-400 line-through" : undefined}>
                <button className="text-left hover:underline" onClick={() => onGo(part)}>
                  {text}
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      {p.sites.length > 0 && (
        <section>
          <h2 className="mb-2 text-base font-semibold">{t("Plessi")}</h2>
          <table className="dtable">
            <thead>
              <tr>
                <th>{t("Plesso")}</th>
                <th>{t("Ordine")}</th>
                <th>{t("Giorni e ore")}</th>
              </tr>
            </thead>
            <tbody>
              {p.sites.map((s) => (
                <tr key={s.id}>
                  <td className="font-medium">
                    {s.name}
                    {s.town && <div className="text-xs font-normal text-zinc-500">{s.town}</div>}
                  </td>
                  <td>{levelName(s.level)}</td>
                  <td className="text-sm">
                    {s.days.map((d, i) =>
                      d.length ? (
                        <div key={i}>
                          <span className="inline-block w-24 text-zinc-500">{days[i]}</span>
                          {d.length === 1 ? t("1 ora") : t("{n} ore", { n: d.length })}, {hhmm(d[0].start)}–{hhmm(d[d.length - 1].end)}
                        </div>
                      ) : null,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {p.teachers.length > 0 && (
        <section>
          <h2 className="mb-2 text-base font-semibold">{t("Docenti")}</h2>
          <table className="dtable">
            <thead>
              <tr>
                <th>{t("Docente")}</th>
                <th className="w-24">{t("Ore")}</th>
                <th>{t("Plessi")}</th>
                <th>{t("Insegna")}</th>
              </tr>
            </thead>
            <tbody>
              {[...p.teachers]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((x) => (
                  <tr key={x.id}>
                    <td className="font-medium">{x.name}</td>
                    <td>{teacherHours(x.id)}</td>
                    <td className="text-sm">{teacherSites(x.id).join(", ")}</td>
                    <td className="text-sm text-zinc-600 dark:text-zinc-400">
                      {p.activities
                        .filter((a) => a.teachers.includes(x.id))
                        .map((a) => `${a.subject} ${a.classes.map(className).join("+")} (${hours(a.lessons)})`)
                        .join(" · ")}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      )}

      {p.classes.length > 0 && (
        <section>
          <h2 className="mb-2 text-base font-semibold">{t("Classi")}</h2>
          <table className="dtable">
            <thead>
              <tr>
                <th className="w-28">{t("Classe")}</th>
                <th className="w-40">{t("Plesso")}</th>
                <th className="w-24">{t("Ore")}</th>
                <th>{t("Materie")}</th>
              </tr>
            </thead>
            <tbody>
              {[...p.classes]
                .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
                .map((c) => (
                  <tr key={c.id}>
                    <td className="font-medium">{c.name}</td>
                    <td className="text-sm">{p.sites.find((s) => s.id === c.site)?.name}</td>
                    <td>{classHours(c.id)}</td>
                    <td className="text-sm text-zinc-600 dark:text-zinc-400">
                      {p.activities
                        .filter((a) => a.classes.includes(c.id))
                        .map((a) => `${a.subject}${a.kind === "support" ? ` (${t("compresenza")})` : ""} ${hours(a.lessons)} · ${a.teachers.map(teacherName).join(", ")}`)
                        .join(" — ")}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      )}

      {year.rules.length > 0 && (
        <section>
          <h2 className="mb-2 text-base font-semibold">{t("Regole dei docenti")}</h2>
          <ul className="space-y-1" data-rules>
            {year.rules.map((r) => (
              <li key={r.id} className="flex items-center gap-2 text-sm">
                <span className={`badge w-24 justify-center ${weightClass(r.weight)}`}>{weightName(r.weight)}</span>
                {tx(r.text)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
