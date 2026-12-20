// The teachers' wishes and limits, as rules of a fixed catalogue: by form, or written in plain
// words and turned into rules by the AI (without names; nothing is added before confirming).
import { ask } from "@tauri-apps/plugin-dialog";
import { Loader2, Pencil, Plus, Sparkles, Trash2, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { setPage } from "../../lib/pageContext";
import { t, tn } from "../../i18n";
import { api, tx, type Constraint, type Problem, type Rule, type RuleProposal, type RuleType, type Weight, type Year } from "../../lib/api";
import { aiModel } from "../../lib/aiModel";
import { Modal } from "../../lib/Modal";
import { toast } from "../../lib/toast";
import { AiMissing, useAiConfigured } from "../ai/common";
import { dayNames } from "../timetable/WeekTable";
import { BatchRulesDialog } from "./BatchRulesDialog";
import { weightName } from "../year/DataView";
import { Empty, Field, newId, Section, toMinutes, toTime } from "./common";

const weightClass = (w: Weight) => (w === "hard" ? "sev-blocking" : w === "high" ? "sev-serious" : "sev-minor");

export const ruleTypes = (): { type: RuleType; name: string }[] => [
  { type: "unavailable", name: t("Non disponibile (giorno o fascia oraria)") },
  { type: "free_days", name: t("Giorni liberi") },
  { type: "max_daily_periods", name: t("Massimo di ore al giorno") },
  { type: "min_daily_periods", name: t("Minimo di ore nei giorni di lavoro") },
  { type: "max_weekly_gaps", name: t("Massimo di ore buche alla settimana") },
  { type: "max_consecutive", name: t("Massimo di ore di fila") },
  { type: "max_site_changes", name: t("Massimo di cambi di plesso al giorno") },
];

function blank(type: RuleType, teacher: string): Rule {
  switch (type) {
    case "unavailable":
      return { type, teacher, day: 0, from: null, to: null };
    case "free_days":
      return { type, teacher, count: 1, days: [] };
    case "min_daily_periods":
      return { type, teacher, min: 2 };
    case "max_site_changes":
      return { type, teacher, max: 1 };
    case "max_weekly_gaps":
      return { type, teacher, max: 2 };
    default:
      return { type, teacher, max: 4 } as Rule;
  }
}

function WeightSelect({ id, value, onChange }: { id: string; value: Weight; onChange: (w: Weight) => void }) {
  return (
    <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value as Weight)}>
      {(["hard", "high", "low"] as Weight[]).map((w) => (
        <option key={w} value={w}>
          {weightName(w)}
        </option>
      ))}
    </select>
  );
}

function RuleDialog({ problem: p, constraint, isNew, onSave, onClose }: { problem: Problem; constraint: Constraint; isNew: boolean; onSave: (c: Constraint) => void; onClose: () => void }) {
  const [c, setC] = useState(constraint);
  const r = c.rule;
  const days = dayNames();
  const setRule = (x: Partial<Rule>) => setC({ ...c, rule: { ...r, ...x } as Rule });
  const num = (v: string, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
  const save = () => {
    if (!p.teachers.some((x) => x.id === r.teacher)) return toast(t("Scegli il docente."), "error");
    if (r.type === "unavailable" && r.from !== null && r.to !== null && r.from >= r.to) return toast(t("La fascia oraria finisce prima di cominciare."), "error");
    onSave({ ...c, note: c.note.trim() });
  };
  return (
    <Modal
      wide
      title={isNew ? t("Nuova regola") : t("Modifica regola")}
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
        <Field label={t("Docente")} id="rule-teacher">
          <select id="rule-teacher" className="field" value={r.teacher} onChange={(e) => setRule({ teacher: e.target.value })}>
            <option value="">{t("Scegli il docente…")}</option>
            {[...p.teachers]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label={t("Quanto conta")} id="rule-weight" hint={t("Obbligatoria: non si viola mai, se si può. Importante: solo se non c'è altro modo. Preferenza: se possibile.")}>
          <WeightSelect id="rule-weight" value={c.weight} onChange={(weight) => setC({ ...c, weight })} />
        </Field>
      </div>
      <div className="mt-3">
        <Field label={t("Regola")} id="rule-type">
          <select id="rule-type" className="field" value={r.type} onChange={(e) => setC({ ...c, rule: blank(e.target.value as RuleType, r.teacher) })}>
            {ruleTypes().map((x) => (
              <option key={x.type} value={x.type}>
                {x.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3" data-rule-params>
        {r.type === "unavailable" && (
          <>
            <Field label={t("Giorno")} id="rule-day">
              <select id="rule-day" className="field w-40" value={r.day} onChange={(e) => setRule({ day: Number(e.target.value) })}>
                {days.map((d, i) => (
                  <option key={i} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex h-9 items-center gap-2 text-sm">
              <input type="checkbox" checked={r.from === null && r.to === null} onChange={(e) => setRule(e.target.checked ? { from: null, to: null } : { from: 8 * 60, to: 10 * 60 })} />
              {t("Tutto il giorno")}
            </label>
            {(r.from !== null || r.to !== null) && (
              <>
                <Field label={t("Dalle")} id="rule-from">
                  <input id="rule-from" className="field w-28" type="time" value={r.from !== null ? toTime(r.from) : ""} onChange={(e) => setRule({ from: toMinutes(e.target.value) })} />
                </Field>
                <Field label={t("Alle")} id="rule-to">
                  <input id="rule-to" className="field w-28" type="time" value={r.to !== null ? toTime(r.to) : ""} onChange={(e) => setRule({ to: toMinutes(e.target.value) })} />
                </Field>
              </>
            )}
          </>
        )}
        {r.type === "free_days" && (
          <>
            <Field label={t("Quanti giorni")} id="rule-count">
              <input id="rule-count" className="field w-20" type="number" min={1} max={3} value={r.count} onChange={(e) => setRule({ count: num(e.target.value, 1, 3) })} />
            </Field>
            <div>
              <span className="label">{t("Scelti tra (nessuno: un giorno qualsiasi)")}</span>
              <div className="flex h-9 items-center gap-3 text-sm">
                {days.map((d, i) => (
                  <label key={i} className="flex items-center gap-1">
                    <input type="checkbox" checked={r.days.includes(i)} onChange={(e) => setRule({ days: e.target.checked ? [...r.days, i].sort() : r.days.filter((x) => x !== i) })} />
                    {d.slice(0, 3)}
                  </label>
                ))}
              </div>
            </div>
          </>
        )}
        {r.type === "min_daily_periods" && (
          <Field label={t("Ore")} id="rule-n">
            <input id="rule-n" className="field w-20" type="number" min={1} max={10} value={r.min} onChange={(e) => setRule({ min: num(e.target.value, 1, 10) })} />
          </Field>
        )}
        {(r.type === "max_daily_periods" || r.type === "max_weekly_gaps" || r.type === "max_consecutive" || r.type === "max_site_changes") && (
          <Field label={r.type === "max_site_changes" ? t("Cambi (0: un solo plesso al giorno)") : t("Ore")} id="rule-n">
            <input id="rule-n" className="field w-20" type="number" min={r.type === "max_site_changes" || r.type === "max_weekly_gaps" ? 0 : 1} max={20} value={r.max} onChange={(e) => setRule({ max: num(e.target.value, 0, 20) })} />
          </Field>
        )}
      </div>
      <div className="mt-3">
        <Field label={t("Perché (facoltativo)")} id="rule-note">
          <input id="rule-note" className="field" value={c.note} onChange={(e) => setC({ ...c, note: e.target.value })} placeholder={t("Per esempio: completa in un'altra scuola")} />
        </Field>
      </div>
    </Modal>
  );
}

function AiDialog({ year, teacher: first, onAdd, onClose }: { year: Year; teacher: string; onAdd: (list: Constraint[]) => void; onClose: () => void }) {
  const p = year.problem;
  const [teacher, setTeacher] = useState(first);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const configured = useAiConfigured();
  const [answer, setAnswer] = useState<{ rules: (RuleProposal & { on: boolean })[]; unsupported: string; sent: string; model: string } | null>(null);
  const propose = async () => {
    setBusy(true);
    setAnswer(null);
    try {
      const r = await api.aiRules(year.id, teacher, text, aiModel());
      setAnswer({ ...r, rules: r.rules.map((x) => ({ ...x, on: true })) });
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };
  const add = () => {
    if (!answer) return;
    const taken = p.constraints.map((c) => c.id);
    onAdd(
      answer.rules
        .filter((x) => x.on)
        .map((x) => {
          const id = newId("regola", taken);
          taken.push(id);
          return { id, weight: x.weight, rule: x.rule, note: text.trim() };
        }),
    );
  };
  const chosen = answer?.rules.filter((x) => x.on).length ?? 0;
  return (
    <Modal
      wide
      title={t("Regole scritte a parole")}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t("Annulla")}
          </button>
          {answer ? (
            <button className="btn btn-primary" disabled={!chosen} onClick={add}>
              {tn(chosen, "Aggiungi 1 regola", "Aggiungi {n} regole")}
            </button>
          ) : (
            <button className="btn btn-primary" disabled={!configured || !teacher || !text.trim() || busy} onClick={propose}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} {t("Proponi le regole")}
            </button>
          )}
        </>
      }
    >
      <AiMissing configured={configured} />
      <div className="space-y-3">
        <Field label={t("Docente")} id="ai-teacher">
          <select id="ai-teacher" className="field" value={teacher} onChange={(e) => (setTeacher(e.target.value), setAnswer(null))}>
            <option value="">{t("Scegli il docente…")}</option>
            {[...p.teachers]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label={t("Cosa chiede")} id="ai-text" hint={t("Come lo direbbe il docente. Prima dell'invio i nomi dei docenti vengono tolti; le regole proposte si aggiungono solo se le confermi.")}>
          <textarea id="ai-text" className="field" rows={3} value={text} onChange={(e) => (setText(e.target.value), setAnswer(null))} placeholder={t("Per esempio: il lunedì non può prima delle 10, e vorrebbe il sabato libero")} />
        </Field>
      </div>
      {answer && (
        <div className="mt-4 space-y-2" data-ai-answer>
          <p className="text-xs text-zinc-500">
            {t("Inviato a {model}:", { model: answer.model })} «{answer.sent}»
          </p>
          {answer.rules.length === 0 && <p className="text-sm">{t("Nessuna regola proposta.")}</p>}
          {answer.rules.map((x, i) => (
            <label key={i} className="flex items-center gap-2 text-sm" data-proposal>
              <input type="checkbox" checked={x.on} onChange={(e) => setAnswer({ ...answer, rules: answer.rules.map((y, j) => (j === i ? { ...y, on: e.target.checked } : y)) })} />
              <select aria-label={t("Quanto conta")} className="field h-7 w-36 text-sm" value={x.weight} onChange={(e) => setAnswer({ ...answer, rules: answer.rules.map((y, j) => (j === i ? { ...y, weight: e.target.value as Weight } : y)) })}>
                {(["hard", "high", "low"] as Weight[]).map((w) => (
                  <option key={w} value={w}>
                    {weightName(w)}
                  </option>
                ))}
              </select>
              {tx(x.text)}
            </label>
          ))}
          {answer.unsupported && (
            <p className="rounded-md bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300" data-unsupported>
              {t("Non diventa una regola:")} {answer.unsupported}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}

export function RulesEditor({ year, save }: { year: Year; save: (p: Problem) => Promise<void> }) {
  const p = year.problem;
  const [who, setWho] = useState("");
  useEffect(() => {
    setPage({ teacher: who || null });
    return () => setPage({ teacher: null });
  }, [who]);
  const [editing, setEditing] = useState<{ c: Constraint; isNew: boolean } | null>(null);
  const [ai, setAi] = useState(false);
  const [batch, setBatch] = useState(false);
  const text = new Map(year.rules.map((r) => [r.id, r]));
  const list = p.constraints.filter((c) => !who || c.rule.teacher === who);
  const store = async (c: Constraint) => {
    const exists = p.constraints.some((x) => x.id === c.id);
    await save({ ...p, constraints: exists ? p.constraints.map((x) => (x.id === c.id ? c : x)) : [...p.constraints, c] });
    setEditing(null);
  };
  const remove = async (c: Constraint) => {
    if (!(await ask(t("Eliminare la regola «{text}»?", { text: tx(text.get(c.id)?.text) }), { title: t("Elimina regola"), kind: "warning", okLabel: t("Elimina"), cancelLabel: t("Annulla") }))) return;
    await save({ ...p, constraints: p.constraints.filter((x) => x.id !== c.id) });
  };
  const fresh = (): Constraint => ({ id: newId("regola", p.constraints.map((c) => c.id)), weight: "high", rule: blank("unavailable", who), note: "" });
  return (
    <Section
      title={t("Regole dei docenti")}
      help={t("Indisponibilità, giorni liberi, limiti di ore: le bozze cercano di rispettarle e segnalano quelle che non ci riescono.")}
      actions={
        <>
          <select className="field w-56" aria-label={t("Docente")} value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">{t("Tutti i docenti")}</option>
            {[...p.teachers]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
          </select>
          <button className="btn" disabled={!p.teachers.length} onClick={() => setAi(true)}>
            <Sparkles className="size-4" /> {t("Scrivi a parole")}
          </button>
          <button className="btn" disabled={!p.teachers.length} onClick={() => setBatch(true)}>
            <Users className="size-4" /> {t("Richieste di tutti")}
          </button>
          <button className="btn" disabled={!p.teachers.length} onClick={() => setEditing({ c: fresh(), isNew: true })}>
            <Plus className="size-4" /> {t("Nuova regola")}
          </button>
        </>
      }
    >
      {!list.length ? (
        <Empty>{t("Nessuna regola.")}</Empty>
      ) : (
        <ul className="space-y-1" data-rules>
          {list.map((c) => (
            <li key={c.id} className="flex items-start gap-2 rounded-md px-1 py-1 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800/50" data-rule>
              <span className={`badge mt-0.5 w-24 justify-center ${weightClass(c.weight)}`}>{weightName(c.weight)}</span>
              <div className="min-w-0 flex-1">
                <div>{tx(text.get(c.id)?.text) || c.rule.type}</div>
                {c.note && <div className="text-xs text-zinc-500">{c.note}</div>}
              </div>
              <button className="btn btn-sm btn-icon" title={t("Modifica")} onClick={() => setEditing({ c, isNew: false })}>
                <Pencil className="size-4" />
              </button>
              <button className="btn btn-sm btn-icon" title={t("Elimina regola")} onClick={() => remove(c)}>
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {editing && <RuleDialog problem={p} constraint={editing.c} isNew={editing.isNew} onSave={store} onClose={() => setEditing(null)} />}
      {ai && (
        <AiDialog
          year={year}
          teacher={who}
          onClose={() => setAi(false)}
          onAdd={async (list) => {
            await save({ ...p, constraints: [...p.constraints, ...list] });
            setAi(false);
            toast(t("Regole aggiunte: {n}.", { n: list.length }));
          }}
        />
      )}
      {batch && (
        <BatchRulesDialog
          year={year}
          onClose={() => setBatch(false)}
          onAdd={async (list) => {
            await save({ ...p, constraints: [...p.constraints, ...list] });
            setBatch(false);
            toast(t("Regole aggiunte: {n}.", { n: list.length }));
          }}
        />
      )}
    </Section>
  );
}
