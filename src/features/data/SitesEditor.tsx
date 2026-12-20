// Plessi: name, town, school level and the bells (the periods of each day).
import { ask } from "@tauri-apps/plugin-dialog";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { t } from "../../i18n";
import type { Level, Period, Problem, Site } from "../../lib/api";
import { hhmm } from "../../lib/grid";
import { Modal } from "../../lib/Modal";
import { toast } from "../../lib/toast";
import { dayNames } from "../timetable/WeekTable";
import { Empty, Field, newId, Section, toMinutes, toTime } from "./common";

export const levelName = (l: Level) => (l === "infanzia" ? t("Infanzia") : l === "primaria" ? t("Primaria") : t("Secondaria di primo grado"));

interface Row {
  start: string;
  end: string;
  days: boolean[];
}

/** The periods of the week as rows (by time) with the days each one is on. */
function rowsOf(site: Site): Row[] {
  const map = new Map<string, Row>();
  site.days.forEach((periods, d) =>
    periods.forEach((p) => {
      const k = `${p.start}-${p.end}`;
      const r = map.get(k) ?? { start: toTime(p.start), end: toTime(p.end), days: [false, false, false, false, false, false] };
      r.days[d] = true;
      map.set(k, r);
    }),
  );
  return [...map.values()].sort((a, b) => (toMinutes(a.start) ?? 0) - (toMinutes(b.start) ?? 0));
}

/** Rows back to the periods of each day; an error message if they are not valid. */
function daysOf(rows: Row[]): Period[][] | string {
  const days: Period[][] = [[], [], [], [], [], []];
  for (const r of rows) {
    const start = toMinutes(r.start);
    const end = toMinutes(r.end);
    if (start === null || end === null || end <= start) return t("Ogni ora deve avere un inizio e una fine dopo l'inizio.");
    r.days.forEach((on, d) => on && days[d].push({ start, end }));
  }
  for (const d of days) {
    d.sort((a, b) => a.start - b.start);
    for (let i = 1; i < d.length; i++) if (d[i].start < d[i - 1].end) return t("Due ore dello stesso giorno si sovrappongono.");
  }
  if (!days.some((d) => d.length)) return t("Il plesso deve avere almeno un'ora di lezione.");
  return days;
}

function SiteDialog({ site, onSave, onClose }: { site: Site; onSave: (s: Site) => void; onClose: () => void }) {
  const [s, setS] = useState(site);
  const [rows, setRows] = useState<Row[]>(() => rowsOf(site));
  const [fill, setFill] = useState({ from: "08:00", minutes: 60, count: 6, saturday: false });
  const names = dayNames();
  const setRow = (i: number, r: Partial<Row>) => setRows(rows.map((x, j) => (j === i ? { ...x, ...r } : x)));
  const addRow = () => {
    const last = rows[rows.length - 1];
    const start = last ? (toMinutes(last.end) ?? 480) : 480;
    setRows([...rows, { start: toTime(start), end: toTime(start + 60), days: last ? [...last.days] : [true, true, true, true, true, false] }]);
  };
  const doFill = () => {
    const from = toMinutes(fill.from) ?? 480;
    setRows(Array.from({ length: fill.count }, (_, i) => ({ start: toTime(from + i * fill.minutes), end: toTime(from + (i + 1) * fill.minutes), days: [true, true, true, true, true, fill.saturday] })));
  };
  const save = () => {
    if (!s.name.trim()) return toast(t("Il plesso ha bisogno di un nome."), "error");
    const days = daysOf(rows);
    if (typeof days === "string") return toast(days, "error");
    onSave({ ...s, name: s.name.trim(), town: s.town.trim(), days });
  };
  return (
    <Modal
      wide
      title={site.name ? t("Plesso {name}", { name: site.name }) : t("Nuovo plesso")}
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
      <div className="grid grid-cols-3 gap-3">
        <Field label={t("Nome")} id="site-name">
          <input id="site-name" className="field" autoFocus value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} />
        </Field>
        <Field label={t("Paese")} id="site-town">
          <input id="site-town" className="field" value={s.town} onChange={(e) => setS({ ...s, town: e.target.value })} />
        </Field>
        <Field label={t("Ordine")} id="site-level">
          <select id="site-level" className="field" value={s.level} onChange={(e) => setS({ ...s, level: e.target.value as Level })}>
            {(["secondaria", "primaria", "infanzia"] as Level[]).map((l) => (
              <option key={l} value={l}>
                {levelName(l)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <h3 className="mt-5 mb-1 font-semibold">{t("Ore di lezione")}</h3>
      <p className="mb-3 text-sm text-zinc-500">{t("Una riga per ogni ora, con i giorni in cui c'è. Le ore del pomeriggio (tempo pieno o prolungato) si aggiungono sotto; le classi che non le fanno si indicano nella classe.")}</p>
      <div className="mb-3 flex flex-wrap items-end gap-2 rounded-md bg-zinc-50 p-2 text-sm dark:bg-zinc-800/50" data-fill>
        <span className="pb-2">{t("Compila: dalle")}</span>
        <input aria-label={t("Prima ora alle")} className="field w-24" type="time" value={fill.from} onChange={(e) => setFill({ ...fill, from: e.target.value })} />
        <input aria-label={t("Ore al giorno")} className="field w-16" type="number" min={1} max={10} value={fill.count} onChange={(e) => setFill({ ...fill, count: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })} />
        <span className="pb-2">{t("ore da")}</span>
        <input aria-label={t("Minuti per ora")} className="field w-16" type="number" min={30} max={120} value={fill.minutes} onChange={(e) => setFill({ ...fill, minutes: Math.max(30, Math.min(120, Number(e.target.value) || 60)) })} />
        <span className="pb-2">{t("minuti")}</span>
        <label className="flex items-center gap-1 pb-2">
          <input type="checkbox" checked={fill.saturday} onChange={(e) => setFill({ ...fill, saturday: e.target.checked })} /> {t("anche il sabato")}
        </label>
        <button className="btn" onClick={doFill}>
          {t("Compila")}
        </button>
      </div>
      <table className="dtable" data-bells>
        <thead>
          <tr>
            <th>{t("Inizio")}</th>
            <th>{t("Fine")}</th>
            {names.map((d) => (
              <th key={d} className="text-center">
                {d.slice(0, 3)}
              </th>
            ))}
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>
                <input aria-label={t("Inizio ora {n}", { n: i + 1 })} className="field w-24" type="time" value={r.start} onChange={(e) => setRow(i, { start: e.target.value })} />
              </td>
              <td>
                <input aria-label={t("Fine ora {n}", { n: i + 1 })} className="field w-24" type="time" value={r.end} onChange={(e) => setRow(i, { end: e.target.value })} />
              </td>
              {r.days.map((on, d) => (
                <td key={d} className="text-center align-middle">
                  <input type="checkbox" aria-label={`${names[d]} ${r.start}`} checked={on} onChange={(e) => setRow(i, { days: r.days.map((x, k) => (k === d ? e.target.checked : x)) })} />
                </td>
              ))}
              <td className="align-middle">
                <button className="btn btn-icon" title={t("Togli quest'ora")} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className="btn mt-2" onClick={addRow}>
        <Plus className="size-4" /> {t("Aggiungi un'ora")}
      </button>
    </Modal>
  );
}

export function SitesEditor({ problem, save }: { problem: Problem; save: (p: Problem) => Promise<void> }) {
  const [editing, setEditing] = useState<Site | null>(null);
  const names = dayNames();
  const store = async (s: Site) => {
    const exists = problem.sites.some((x) => x.id === s.id);
    await save({ ...problem, sites: exists ? problem.sites.map((x) => (x.id === s.id ? s : x)) : [...problem.sites, s] });
    setEditing(null);
  };
  const remove = async (s: Site) => {
    const n = problem.classes.filter((c) => c.site === s.id).length;
    if (n) return toast(t("Nel plesso {name} ci sono {n} classi: spostale o eliminale prima.", { name: s.name, n }), "error");
    if (!(await ask(t("Eliminare il plesso {name}?", { name: s.name }), { title: t("Elimina plesso"), kind: "warning", okLabel: t("Elimina"), cancelLabel: t("Annulla") }))) return;
    await save({ ...problem, sites: problem.sites.filter((x) => x.id !== s.id), travel: problem.travel.filter((x) => x.from !== s.id && x.to !== s.id) });
  };
  const fresh = (): Site => ({ id: newId(`plesso-${problem.sites.length + 1}`, problem.sites.map((x) => x.id)), name: "", town: "", level: "secondaria", days: [[], [], [], [], [], []] });
  return (
    <Section
      title={t("Plessi")}
      help={t("Gli edifici dell'istituto, ognuno con il suo orario delle campanelle.")}
      actions={
        <button className="btn" onClick={() => setEditing(fresh())}>
          <Plus className="size-4" /> {t("Nuovo plesso")}
        </button>
      }
    >
      {!problem.sites.length && <Empty>{t("Nessun plesso: comincia da qui.")}</Empty>}
      <div className="grid gap-3 md:grid-cols-2">
        {problem.sites.map((s) => (
          <div key={s.id} className="card p-3" data-site={s.name}>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{s.name}</div>
                <div className="text-sm text-zinc-500">
                  {[s.town, levelName(s.level)].filter(Boolean).join(" · ")} · {t("{n} classi", { n: problem.classes.filter((c) => c.site === s.id).length })}
                </div>
              </div>
              <button className="btn btn-sm btn-icon" title={t("Modifica")} onClick={() => setEditing(s)}>
                <Pencil className="size-4" />
              </button>
              <button className="btn btn-sm btn-icon" title={t("Elimina plesso")} onClick={() => remove(s)}>
                <Trash2 className="size-4" />
              </button>
            </div>
            <div className="mt-2 text-sm">
              {s.days.map((d, i) =>
                d.length ? (
                  <div key={i}>
                    <span className="inline-block w-24 text-zinc-500">{names[i]}</span>
                    {d.length === 1 ? t("1 ora") : t("{n} ore", { n: d.length })}, {hhmm(d[0].start)}–{hhmm(d[d.length - 1].end)}
                  </div>
                ) : null,
              )}
            </div>
          </div>
        ))}
      </div>
      {editing && <SiteDialog site={editing} onSave={store} onClose={() => setEditing(null)} />}
    </Section>
  );
}
