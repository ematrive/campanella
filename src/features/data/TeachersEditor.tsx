// Teachers: name, hours of service, notes; a list pasted from a spreadsheet; a substitute from a
// date (mid-year).
import { ask } from "@tauri-apps/plugin-dialog";
import { ClipboardPaste, Pencil, Plus, Replace, Trash2 } from "lucide-react";
import { useState } from "react";
import { t, tn } from "../../i18n";
import { api, type Problem, type Teacher, type Year } from "../../lib/api";
import { Modal } from "../../lib/Modal";
import { toast } from "../../lib/toast";
import { className, Empty, Field, newId, Section, teacherHours } from "./common";

function TeacherDialog({ teacher, onSave, onClose }: { teacher: Teacher; onSave: (t: Teacher) => void; onClose: () => void }) {
  const [x, setX] = useState(teacher);
  const save = () => (x.name.trim() ? onSave({ ...x, name: x.name.trim(), note: (x.note ?? "").trim() }) : toast(t("Il docente ha bisogno di un nome."), "error"));
  return (
    <Modal
      title={teacher.name ? teacher.name : t("Nuovo docente")}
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
      <div className="space-y-3">
        <Field label={t("Nome e cognome")} id="teacher-name">
          <input id="teacher-name" className="field" autoFocus value={x.name} onChange={(e) => setX({ ...x, name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && save()} />
        </Field>
        <Field label={t("Ore di servizio a settimana")} id="teacher-hours" hint={t("Facoltativo: 18 per una cattedra intera. Serve solo a segnalare se le ore assegnate non tornano.")}>
          <input id="teacher-hours" className="field w-24" type="number" min={0} max={40} value={x.hours ?? ""} onChange={(e) => setX({ ...x, hours: e.target.value === "" ? null : Math.max(0, Math.min(40, Number(e.target.value))) })} />
        </Field>
        <Field label={t("Note")} id="teacher-note" hint={t("Per esempio dove completa l'orario. Le note non cambiano l'orario: per questo servono le regole.")}>
          <textarea id="teacher-note" className="field" rows={2} value={x.note ?? ""} onChange={(e) => setX({ ...x, note: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

/** "Anna Bellandi; 18" or "Anna Bellandi<TAB>18", one per line (copied from a spreadsheet). */
export function parseTeacherList(text: string): { name: string; hours: number | null }[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [name, h] = l.split(/[;\t]/).map((x) => x.trim());
      const hours = h && /^\d{1,2}$/.test(h) ? Number(h) : null;
      return { name, hours };
    })
    .filter((x) => x.name);
}

function PasteDialog({ onAdd, onClose }: { onAdd: (list: { name: string; hours: number | null }[]) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  const list = parseTeacherList(text);
  return (
    <Modal
      title={t("Incolla un elenco di docenti")}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t("Annulla")}
          </button>
          <button className="btn btn-primary" disabled={!list.length} onClick={() => onAdd(list)}>
            {tn(list.length, "Aggiungi 1 docente", "Aggiungi {n} docenti")}
          </button>
        </>
      }
    >
      <p className="mb-2 text-sm text-zinc-500">{t("Un docente per riga; dopo il nome, separate da un punto e virgola o da una tabulazione, le ore di servizio. Si può incollare direttamente da un foglio di calcolo (due colonne).")}</p>
      <textarea aria-label={t("Elenco dei docenti")} className="field font-mono text-sm" rows={10} autoFocus placeholder={"Anna Bellandi; 18\nMarco Ferretti; 18\nLaura Fontana; 14"} value={text} onChange={(e) => setText(e.target.value)} />
    </Modal>
  );
}

function SubstituteDialog({ year, teacher, onDone, onClose }: { year: Year; teacher: Teacher; onDone: () => void; onClose: () => void }) {
  const [name, setName] = useState("");
  const [from, setFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [keepRules, setKeepRules] = useState(false);
  const rules = year.problem.constraints.filter((c) => c.rule.teacher === teacher.id).length;
  const go = async () => {
    try {
      const [y, m, d] = from.split("-");
      await api.substitute(year.id, teacher.id, name, `${d}/${m}/${y}`, keepRules);
      toast(t("{new} sostituisce {old}: stesse lezioni, stesso orario.", { new: name.trim(), old: teacher.name }));
      onDone();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  return (
    <Modal
      title={t("Sostituisci {name}", { name: teacher.name })}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t("Annulla")}
          </button>
          <button className="btn btn-primary" disabled={!name.trim() || !from} onClick={go}>
            {t("Sostituisci")}
          </button>
        </>
      }
    >
      <p className="mb-3 text-sm text-zinc-500">{t("Per una supplenza lunga, un trasferimento, una maternità: chi arriva prende le lezioni e il posto nell'orario. L'orario definitivo di prima resta nello storico delle versioni.")}</p>
      <div className="space-y-3">
        <Field label={t("Chi sostituisce")} id="sub-name">
          <input id="sub-name" className="field" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t("Dal giorno")} id="sub-from">
          <input id="sub-from" className="field w-44" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        {rules > 0 && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={keepRules} onChange={(e) => setKeepRules(e.target.checked)} />
            {t("Tieni le sue regole ({n}) per chi sostituisce", { n: rules })}
          </label>
        )}
      </div>
    </Modal>
  );
}

export function TeachersEditor({ year, save, reload }: { year: Year; save: (p: Problem) => Promise<void>; reload: () => void }) {
  const p = year.problem;
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [paste, setPaste] = useState(false);
  const [substitute, setSubstitute] = useState<Teacher | null>(null);
  const ids = p.teachers.map((x) => x.id);
  const store = async (x: Teacher) => {
    const exists = p.teachers.some((y) => y.id === x.id);
    await save({ ...p, teachers: exists ? p.teachers.map((y) => (y.id === x.id ? x : y)) : [...p.teachers, x] });
    setEditing(null);
  };
  const addList = async (list: { name: string; hours: number | null }[]) => {
    const taken = [...ids];
    const added: Teacher[] = list.map((x) => {
      const id = newId(x.name, taken);
      taken.push(id);
      return { id, name: x.name, hours: x.hours, note: "" };
    });
    await save({ ...p, teachers: [...p.teachers, ...added] });
    setPaste(false);
  };
  const remove = async (x: Teacher) => {
    const lessons = p.activities.filter((a) => a.teachers.includes(x.id)).length;
    const msg = lessons ? t("Eliminare {name}? Le sue {n} materie restano senza docente e le sue regole vengono eliminate.", { name: x.name, n: lessons }) : t("Eliminare {name}?", { name: x.name });
    if (!(await ask(msg, { title: t("Elimina docente"), kind: "warning", okLabel: t("Elimina"), cancelLabel: t("Annulla") }))) return;
    await save({
      ...p,
      teachers: p.teachers.filter((y) => y.id !== x.id),
      activities: p.activities.map((a) => ({ ...a, teachers: a.teachers.filter((y) => y !== x.id) })),
      constraints: p.constraints.filter((c) => c.rule.teacher !== x.id),
    });
  };
  const sorted = [...p.teachers].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Section
      title={t("Docenti")}
      help={t("Le ore assegnate vengono dalle materie delle classi. Il pulsante con le frecce serve per una sostituzione durante l'anno.")}
      actions={
        <>
          <button className="btn" onClick={() => setPaste(true)}>
            <ClipboardPaste className="size-4" /> {t("Incolla elenco")}
          </button>
          <button className="btn" onClick={() => setEditing({ id: newId("docente", ids), name: "", hours: 18, note: "" })}>
            <Plus className="size-4" /> {t("Nuovo docente")}
          </button>
        </>
      }
    >
      {!p.teachers.length ? (
        <Empty>{t("Nessun docente.")}</Empty>
      ) : (
        <table className="dtable" data-teachers>
          <thead>
            <tr>
              <th>{t("Docente")}</th>
              <th className="w-28">{t("Ore")}</th>
              <th>{t("Insegna")}</th>
              <th className="w-32" />
            </tr>
          </thead>
          <tbody>
            {sorted.map((x) => {
              const got = teacherHours(p, x.id);
              const off = x.hours != null && x.hours !== got;
              const acts = p.activities.filter((a) => a.teachers.includes(x.id));
              return (
                <tr key={x.id} data-teacher={x.name}>
                  <td>
                    <div className="font-medium">{x.name}</div>
                    {x.note && <div className="text-xs text-zinc-500">{x.note}</div>}
                  </td>
                  <td className={off ? "text-amber-700 dark:text-amber-400" : undefined} title={off ? t("Ore assegnate diverse dalle ore di servizio") : undefined}>
                    {x.hours != null ? t("{got} su {hours}", { got, hours: x.hours }) : got}
                  </td>
                  <td className="text-sm text-zinc-600 dark:text-zinc-400">{acts.map((a) => `${a.subject} ${a.classes.map((c) => className(p, c)).join("+")}`).join(" · ")}</td>
                  <td className="text-right whitespace-nowrap">
                    <button className="btn btn-sm btn-icon" title={t("Modifica")} onClick={() => setEditing(x)}>
                      <Pencil className="size-4" />
                    </button>{" "}
                    <button className="btn btn-sm btn-icon" title={t("Sostituisci")} onClick={() => setSubstitute(x)}>
                      <Replace className="size-4" />
                    </button>{" "}
                    <button className="btn btn-sm btn-icon" title={t("Elimina docente")} onClick={() => remove(x)}>
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {editing && <TeacherDialog teacher={editing} onSave={store} onClose={() => setEditing(null)} />}
      {paste && <PasteDialog onAdd={addList} onClose={() => setPaste(false)} />}
      {substitute && (
        <SubstituteDialog
          year={year}
          teacher={substitute}
          onClose={() => setSubstitute(null)}
          onDone={() => {
            setSubstitute(null);
            reload();
          }}
        />
      )}
    </Section>
  );
}
