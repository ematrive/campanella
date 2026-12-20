// Classes: name, plesso, the periods they are at school (all of the plesso, or some: tempo
// prolungato for a few classes), and a quick copy of another class's subjects.
import { ask } from "@tauri-apps/plugin-dialog";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { t } from "../../i18n";
import type { Activity, Class, Problem } from "../../lib/api";
import { hhmm } from "../../lib/grid";
import { Modal } from "../../lib/Modal";
import { toast } from "../../lib/toast";
import { dayNames } from "../timetable/WeekTable";
import { className, classHours, classOpen, Empty, Field, newId, Section } from "./common";

function ClassDialog({ problem, cls, isNew, onSave, onClose }: { problem: Problem; cls: Class; isNew: boolean; onSave: (c: Class, copyFrom: string) => void; onClose: () => void }) {
  const [c, setC] = useState(cls);
  const [custom, setCustom] = useState(cls.open.length > 0);
  const [open, setOpen] = useState(() => new Set(cls.open.map(([d, p]) => `${d}|${p}`)));
  const [copyFrom, setCopyFrom] = useState("");
  const site = problem.sites.find((s) => s.id === c.site);
  const names = dayNames();
  const allOf = () => new Set(site ? site.days.flatMap((d, di) => d.map((_, pi) => `${di}|${pi}`)) : []);
  const toggleCustom = (on: boolean) => {
    setCustom(on);
    if (on && !open.size) setOpen(allOf());
  };
  const save = () => {
    if (!c.name.trim()) return toast(t("La classe ha bisogno di un nome."), "error");
    if (!site) return toast(t("Scegli il plesso della classe."), "error");
    const list: [number, number][] = custom ? [...open].map((k) => k.split("|").map(Number) as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]) : [];
    if (custom && !list.length) return toast(t("La classe deve avere almeno un'ora di scuola."), "error");
    onSave({ ...c, name: c.name.trim(), open: list }, copyFrom);
  };
  const maxPeriods = site ? Math.max(0, ...site.days.map((d) => d.length)) : 0;
  return (
    <Modal
      wide
      title={isNew ? t("Nuova classe") : t("Classe {name}", { name: cls.name })}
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
        <Field label={t("Nome")} id="class-name">
          <input id="class-name" className="field" autoFocus placeholder="1A" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />
        </Field>
        <Field label={t("Plesso")} id="class-site">
          <select id="class-site" className="field" value={c.site} onChange={(e) => (setC({ ...c, site: e.target.value }), setOpen(new Set()), setCustom(false))}>
            {problem.sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {isNew && problem.classes.length > 0 && (
        <div className="mt-3">
          <Field label={t("Materie e docenti")} id="class-copy" hint={t("Copiando da un'altra classe si parte dalle sue materie, con gli stessi docenti: poi si cambia solo quello che serve.")}>
            <select id="class-copy" className="field" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
              <option value="">{t("Nessuna materia per ora")}</option>
              {problem.classes.map((x) => (
                <option key={x.id} value={x.id}>
                  {t("Copia da {name}", { name: className(problem, x.id) })}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}
      <h3 className="mt-4 mb-2 font-semibold">{t("Ore di scuola della classe")}</h3>
      <div className="space-y-1 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" name="class-open" checked={!custom} onChange={() => toggleCustom(false)} /> {t("Tutte le ore del plesso")}
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="class-open" checked={custom} onChange={() => toggleCustom(true)} /> {t("Solo alcune ore (per esempio senza i pomeriggi del tempo prolungato)")}
        </label>
      </div>
      {custom && site && (
        <table className="dtable mt-2 w-auto text-sm" data-class-open>
          <thead>
            <tr>
              <th />
              {site.days.map((d, di) => (d.length ? <th key={di}>{names[di].slice(0, 3)}</th> : null))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: maxPeriods }, (_, pi) => (
              <tr key={pi}>
                <th className="text-zinc-500">{t("{n}ª ora", { n: pi + 1 })}</th>
                {site.days.map((d, di) =>
                  d.length ? (
                    <td key={di} className="text-center" title={d[pi] ? `${hhmm(d[pi].start)}–${hhmm(d[pi].end)}` : undefined}>
                      {d[pi] && (
                        <input
                          type="checkbox"
                          aria-label={`${names[di]} ${pi + 1}`}
                          checked={open.has(`${di}|${pi}`)}
                          onChange={(e) => {
                            const next = new Set(open);
                            if (e.target.checked) next.add(`${di}|${pi}`);
                            else next.delete(`${di}|${pi}`);
                            setOpen(next);
                          }}
                        />
                      )}
                    </td>
                  ) : null,
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Modal>
  );
}

export function ClassesEditor({ problem: p, save, onSubjects }: { problem: Problem; save: (p: Problem) => Promise<void>; onSubjects: (classId: string) => void }) {
  const [editing, setEditing] = useState<{ cls: Class; isNew: boolean } | null>(null);
  const store = async (c: Class, copyFrom: string) => {
    const exists = p.classes.some((x) => x.id === c.id);
    let activities = p.activities;
    if (copyFrom) {
      const taken = p.activities.map((a) => a.id);
      const copies: Activity[] = p.activities
        .filter((a) => a.classes.includes(copyFrom))
        .map((a) => {
          const id = newId(`${c.name}-${a.subject}`, taken);
          taken.push(id);
          return { ...a, id, classes: [c.id], lessons: [...a.lessons], teachers: [...a.teachers] };
        });
      activities = [...activities, ...copies];
    }
    await save({ ...p, classes: exists ? p.classes.map((x) => (x.id === c.id ? c : x)) : [...p.classes, c], activities });
    setEditing(null);
  };
  const remove = async (c: Class) => {
    const n = p.activities.filter((a) => a.classes.includes(c.id)).length;
    if (!(await ask(n ? t("Eliminare la classe {name} con le sue {n} materie?", { name: c.name, n }) : t("Eliminare la classe {name}?", { name: c.name }), { title: t("Elimina classe"), kind: "warning", okLabel: t("Elimina"), cancelLabel: t("Annulla") }))) return;
    await save({ ...p, classes: p.classes.filter((x) => x.id !== c.id), activities: p.activities.map((a) => ({ ...a, classes: a.classes.filter((x) => x !== c.id) })).filter((a) => a.classes.length) });
  };
  const fresh = (): Class => ({ id: newId(`classe-${p.classes.length + 1}`, p.classes.map((x) => x.id)), name: "", site: p.sites[0]?.id ?? "", open: [] });
  const sorted = [...p.classes].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }) || a.site.localeCompare(b.site));
  return (
    <Section
      title={t("Classi")}
      help={t("Le ore di lezione di una classe devono riempire esattamente le sue ore di scuola: il conto è nella colonna Ore.")}
      actions={
        <button className="btn" disabled={!p.sites.length} title={!p.sites.length ? t("Prima aggiungi un plesso") : undefined} onClick={() => setEditing({ cls: fresh(), isNew: true })}>
          <Plus className="size-4" /> {t("Nuova classe")}
        </button>
      }
    >
      {!p.classes.length ? (
        <Empty>{p.sites.length ? t("Nessuna classe.") : t("Prima aggiungi un plesso, poi le sue classi.")}</Empty>
      ) : (
        <table className="dtable" data-classes>
          <thead>
            <tr>
              <th className="w-28">{t("Classe")}</th>
              <th className="w-44">{t("Plesso")}</th>
              <th className="w-28">{t("Ore")}</th>
              <th>{t("Materie")}</th>
              <th className="w-24" />
            </tr>
          </thead>
          <tbody>
            {sorted.map((c) => {
              const got = classHours(p, c.id);
              const want = classOpen(p, c.id);
              const acts = p.activities.filter((a) => a.classes.includes(c.id));
              return (
                <tr key={c.id} data-class={className(p, c.id)}>
                  <td className="font-medium">{c.name}</td>
                  <td className="text-sm">
                    {p.sites.find((s) => s.id === c.site)?.name}
                    {c.open.length > 0 && <div className="text-xs text-zinc-500">{t("orario ridotto")}</div>}
                  </td>
                  <td className={got !== want ? "text-amber-700 dark:text-amber-400" : undefined}>{t("{got} su {hours}", { got, hours: want })}</td>
                  <td className="text-sm">
                    <button className="text-left text-sky-700 hover:underline dark:text-sky-400" onClick={() => onSubjects(c.id)}>
                      {acts.length ? acts.map((a) => a.subject).join(", ") : t("Aggiungi le materie")}
                    </button>
                  </td>
                  <td className="text-right whitespace-nowrap">
                    <button className="btn btn-sm btn-icon" title={t("Modifica")} onClick={() => setEditing({ cls: c, isNew: false })}>
                      <Pencil className="size-4" />
                    </button>{" "}
                    <button className="btn btn-sm btn-icon" title={t("Elimina classe")} onClick={() => remove(c)}>
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {editing && <ClassDialog problem={p} cls={editing.cls} isNew={editing.isNew} onSave={store} onClose={() => setEditing(null)} />}
    </Section>
  );
}
