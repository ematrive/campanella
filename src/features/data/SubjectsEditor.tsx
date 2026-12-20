// Subjects of a class: who teaches them and how the hours are split into lessons (2+1+1: a
// double period and two single ones). Lessons in compresenza (sostegno, potenziamento) run
// alongside the class's lessons.
import { ask } from "@tauri-apps/plugin-dialog";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { t } from "../../i18n";
import type { Activity, Problem } from "../../lib/api";
import { Modal } from "../../lib/Modal";
import { toast } from "../../lib/toast";
import { className, classHours, classOpen, Empty, Field, formatLessons, newId, parseLessons, Section, sum, teacherName } from "./common";

function Chips({ items, label, onRemove }: { items: { id: string; name: string }[]; label: string; onRemove: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((x) => (
        <span key={x.id} className="badge sev-minor">
          {x.name}
          <button title={t("Togli {name}", { name: x.name })} aria-label={`${label}: ${t("Togli {name}", { name: x.name })}`} onClick={() => onRemove(x.id)}>
            <X className="size-3" />
          </button>
        </span>
      ))}
    </div>
  );
}

function ActivityDialog({ problem: p, activity, isNew, onSave, onClose }: { problem: Problem; activity: Activity; isNew: boolean; onSave: (a: Activity) => void; onClose: () => void }) {
  const [a, setA] = useState(activity);
  const [lessons, setLessons] = useState(formatLessons(activity.lessons));
  const parsed = parseLessons(lessons);
  const site = p.classes.find((c) => c.id === a.classes[0])?.site;
  const subjects = [...new Set(p.activities.map((x) => x.subject))].sort();
  const save = () => {
    if (!a.subject.trim()) return toast(t("Scrivi il nome della materia."), "error");
    if (!parsed) return toast(t("Le lezioni si scrivono come 2+1+1: un numero di ore per ogni lezione, da 1 a 6."), "error");
    if (!a.classes.length) return toast(t("La materia deve avere almeno una classe."), "error");
    onSave({ ...a, subject: a.subject.trim(), lessons: parsed });
  };
  return (
    <Modal
      wide
      title={isNew ? t("Nuova materia") : `${activity.subject} · ${activity.classes.map((c) => className(p, c)).join("+")}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t("Annulla")}
          </button>
          <button className="btn btn-primary" onClick={save}>
            {t("Salva")}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Materia")} id="act-subject">
          <input id="act-subject" className="field" list="act-subjects" autoFocus value={a.subject} onChange={(e) => setA({ ...a, subject: e.target.value })} />
          <datalist id="act-subjects">
            {subjects.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>
        <Field label={t("Lezioni (ore di ciascuna)")} id="act-lessons" hint={parsed ? t("{n} ore alla settimana in {k} lezioni", { n: sum(parsed), k: parsed.length }) : t("Per esempio 2+1+1+1: una lezione di due ore e tre di un'ora.")}>
          <input id="act-lessons" className={`field ${parsed ? "" : "border-red-400"}`} value={lessons} onChange={(e) => setLessons(e.target.value)} />
        </Field>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <Field label={t("Docenti")} id="act-teacher-add">
            <select
              id="act-teacher-add"
              className="field"
              value=""
              onChange={(e) => e.target.value && setA({ ...a, teachers: [...a.teachers, e.target.value] })}
            >
              <option value="">{a.teachers.length ? t("Aggiungi un altro docente…") : t("Scegli il docente…")}</option>
              {[...p.teachers]
                .filter((x) => !a.teachers.includes(x.id))
                .sort((x, y) => x.name.localeCompare(y.name))
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </select>
          </Field>
          <div className="mt-2">
            <Chips label={t("Docenti")} items={a.teachers.map((id) => ({ id, name: teacherName(p, id) }))} onRemove={(id) => setA({ ...a, teachers: a.teachers.filter((x) => x !== id) })} />
          </div>
        </div>
        <div>
          <Field label={t("Classi")} id="act-class-add" hint={t("Più classi dello stesso plesso: lezione insieme (classi aperte).")}>
            <select id="act-class-add" className="field" value="" onChange={(e) => e.target.value && setA({ ...a, classes: [...a.classes, e.target.value] })}>
              <option value="">{t("Aggiungi una classe…")}</option>
              {p.classes
                .filter((c) => !a.classes.includes(c.id) && (!site || c.site === site))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {className(p, c.id)}
                  </option>
                ))}
            </select>
          </Field>
          <div className="mt-2">
            <Chips label={t("Classi")} items={a.classes.map((id) => ({ id, name: className(p, id) }))} onRemove={(id) => setA({ ...a, classes: a.classes.filter((x) => x !== id) })} />
          </div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Field label={t("Tipo")} id="act-kind">
          <select id="act-kind" className="field" value={a.kind} onChange={(e) => setA({ ...a, kind: e.target.value as Activity["kind"] })}>
            <option value="main">{t("Lezione della classe")}</option>
            <option value="support">{t("In compresenza (sostegno, potenziamento)")}</option>
          </select>
        </Field>
        <Field label={t("Spazio")} id="act-resource" hint={t("Palestra o laboratorio: una classe alla volta.")}>
          <select id="act-resource" className="field" value={a.resource ?? ""} onChange={(e) => setA({ ...a, resource: e.target.value || null })}>
            <option value="">{t("Nessuno")}</option>
            {p.resources.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={a.spread} onChange={(e) => setA({ ...a, spread: e.target.checked })} />
        {t("Lezioni in giorni diversi (se possibile)")}
      </label>
    </Modal>
  );
}

export function SubjectsEditor({ problem: p, save, classId, setClassId }: { problem: Problem; save: (p: Problem) => Promise<void>; classId: string | null; setClassId: (id: string) => void }) {
  const [editing, setEditing] = useState<{ a: Activity; isNew: boolean } | null>(null);
  const classes = [...p.classes].sort((a, b) => className(p, a.id).localeCompare(className(p, b.id), undefined, { numeric: true }));
  const current = classes.find((c) => c.id === classId) ?? classes[0];
  const store = async (a: Activity) => {
    const exists = p.activities.some((x) => x.id === a.id);
    await save({ ...p, activities: exists ? p.activities.map((x) => (x.id === a.id ? a : x)) : [...p.activities, a] });
    setEditing(null);
  };
  const remove = async (a: Activity) => {
    if (!(await ask(t("Eliminare {subject} di {classes}?", { subject: a.subject, classes: a.classes.map((c) => className(p, c)).join("+") }), { title: t("Elimina materia"), kind: "warning", okLabel: t("Elimina"), cancelLabel: t("Annulla") }))) return;
    await save({ ...p, activities: p.activities.filter((x) => x.id !== a.id) });
  };
  if (!current) return <Empty>{t("Prima aggiungi le classi.")}</Empty>;
  const acts = p.activities.filter((a) => a.classes.includes(current.id));
  const got = classHours(p, current.id);
  const want = classOpen(p, current.id);
  const fresh = (): Activity => ({ id: newId(`${current.name}-materia`, p.activities.map((x) => x.id)), subject: "", teachers: [], classes: [current.id], lessons: [1], kind: "main", resource: null, spread: true });
  return (
    <Section
      title={t("Materie e ore")}
      help={t("Per ogni classe: le materie, chi le insegna e come si dividono le ore in lezioni. «2+1+1» vuol dire una lezione di due ore di fila e due di un'ora.")}
      actions={
        <>
          <select className="field w-56" aria-label={t("Classe")} value={current.id} onChange={(e) => setClassId(e.target.value)}>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {className(p, c.id)}
              </option>
            ))}
          </select>
          <button className="btn" onClick={() => setEditing({ a: fresh(), isNew: true })}>
            <Plus className="size-4" /> {t("Nuova materia")}
          </button>
        </>
      }
    >
      <p className={`text-sm ${got !== want ? "text-amber-700 dark:text-amber-400" : "text-zinc-500"}`} data-class-hours>
        {t("{name}: {got} ore di lezione su {hours} ore di scuola", { name: className(p, current.id), got, hours: want })}
      </p>
      {!acts.length ? (
        <Empty>{t("Nessuna materia per questa classe.")}</Empty>
      ) : (
        <table className="dtable" data-activities>
          <thead>
            <tr>
              <th>{t("Materia")}</th>
              <th>{t("Docenti")}</th>
              <th className="w-28">{t("Lezioni")}</th>
              <th className="w-16">{t("Ore")}</th>
              <th>{t("Note")}</th>
              <th className="w-24" />
            </tr>
          </thead>
          <tbody>
            {acts.map((a) => (
              <tr key={a.id} data-activity={a.subject}>
                <td className="font-medium">{a.subject}</td>
                <td className="text-sm">{a.teachers.length ? a.teachers.map((x) => teacherName(p, x)).join(", ") : <span className="text-amber-700 dark:text-amber-400">{t("nessun docente")}</span>}</td>
                <td>{formatLessons(a.lessons)}</td>
                <td>{sum(a.lessons)}</td>
                <td className="text-xs text-zinc-500">
                  {[a.kind === "support" ? t("compresenza") : "", a.classes.length > 1 ? t("con {classes}", { classes: a.classes.filter((c) => c !== current.id).map((c) => className(p, c)).join(", ") }) : "", a.resource ? (p.resources.find((r) => r.id === a.resource)?.name ?? "") : "", a.spread ? "" : t("anche nello stesso giorno")]
                    .filter(Boolean)
                    .join(" · ")}
                </td>
                <td className="text-right whitespace-nowrap">
                  <button className="btn btn-sm btn-icon" title={t("Modifica")} onClick={() => setEditing({ a, isNew: false })}>
                    <Pencil className="size-4" />
                  </button>{" "}
                  <button className="btn btn-sm btn-icon" title={t("Elimina materia")} onClick={() => remove(a)}>
                    <Trash2 className="size-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {editing && <ActivityDialog problem={p} activity={editing.a} isNew={editing.isNew} onSave={store} onClose={() => setEditing(null)} />}
    </Section>
  );
}
