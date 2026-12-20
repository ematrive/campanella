// The requests of all the teachers at once (a form's answers, emails, notes): the AI splits them
// by teacher and proposes the rules; names leave as codes (D1, D2…). Nothing is added until the
// user confirms.
import { Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import { t, tn } from "../../i18n";
import { aiModel } from "../../lib/aiModel";
import { api, tx, type BatchAnswer, type Constraint, type Weight, type Year } from "../../lib/api";
import { Modal } from "../../lib/Modal";
import { toast } from "../../lib/toast";
import { AiMissing, Sent, useAiConfigured } from "../ai/common";
import { weightName } from "../year/DataView";
import { newId } from "./common";

type Request = BatchAnswer["requests"][number];
type Answer = Omit<BatchAnswer, "requests"> & { requests: (Omit<Request, "rules"> & { rules: (Request["rules"][number] & { on: boolean })[] })[] };

export function BatchRulesDialog({ year, onAdd, onClose }: { year: Year; onAdd: (list: Constraint[]) => void; onClose: () => void }) {
  const configured = useAiConfigured();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const propose = async () => {
    setBusy(true);
    setAnswer(null);
    try {
      const r = await api.aiRulesBatch(year.id, text, aiModel());
      setAnswer({ ...r, requests: r.requests.map((q) => ({ ...q, rules: q.rules.map((x) => ({ ...x, on: !x.exists })) })) });
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };
  const change = (i: number, j: number, patch: Partial<{ on: boolean; weight: Weight }>) =>
    answer && setAnswer({ ...answer, requests: answer.requests.map((q, a) => (a !== i ? q : { ...q, rules: q.rules.map((x, b) => (b === j ? { ...x, ...patch } : x)) })) });
  const chosen = answer?.requests.flatMap((q) => q.rules.filter((x) => x.on).map((x) => ({ ...x, note: q.quote }))) ?? [];
  const add = () => {
    const taken = year.problem.constraints.map((c) => c.id);
    onAdd(
      chosen.map((x) => {
        const id = newId("regola", taken);
        taken.push(id);
        return { id, weight: x.weight, rule: x.rule, note: x.note };
      }),
    );
  };
  return (
    <Modal
      wide
      title={t("Richieste di tutti i docenti")}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t("Annulla")}
          </button>
          {answer ? (
            <button className="btn btn-primary" disabled={!chosen.length} onClick={add}>
              {tn(chosen.length, "Aggiungi 1 regola", "Aggiungi {n} regole")}
            </button>
          ) : (
            <button className="btn btn-primary" disabled={!configured || !text.trim() || busy} onClick={propose}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} {t("Proponi le regole")}
            </button>
          )}
        </>
      }
    >
      <AiMissing configured={configured} />
      {!answer ? (
        <>
          <label className="label" htmlFor="batch-text">
            {t("Le richieste, come le hai ricevute")}
          </label>
          <textarea
            id="batch-text"
            className="field font-mono text-sm"
            rows={12}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("Per esempio:\nAnna Bellandi: il venerdì libero, se possibile\nPaolo Conti – il lunedì non prima delle 10 (porta i figli a scuola)\nConti vorrebbe anche non più di 4 ore al giorno")}
          />
          <p className="mt-1 text-xs text-zinc-500">{t("Incolla le risposte di un modulo, le email o i tuoi appunti, anche in disordine: l'AI capisce chi chiede cosa. Prima dell'invio i nomi diventano codici (D1, D2…); le regole si aggiungono solo se le confermi.")}</p>
        </>
      ) : (
        <div className="space-y-3" data-batch>
          <Sent sent={answer.sent} model={answer.model} />
          {answer.requests.length === 0 && <p className="text-sm">{t("Nessuna regola proposta.")}</p>}
          {answer.requests.map((q, i) => (
            <section key={q.teacher} className="rounded-md border border-zinc-200 p-2 dark:border-zinc-800" data-batch-teacher={q.name}>
              <div className="font-medium">{q.name}</div>
              {q.quote && <p className="mb-1 text-xs text-zinc-500 italic">«{q.quote}»</p>}
              {q.rules.map((x, j) => (
                <label key={j} className="flex items-center gap-2 text-sm" data-proposal>
                  <input type="checkbox" checked={x.on} onChange={(e) => change(i, j, { on: e.target.checked })} />
                  <select aria-label={t("Quanto conta")} className="field h-7 w-36 text-sm" value={x.weight} onChange={(e) => change(i, j, { weight: e.target.value as Weight })}>
                    {(["hard", "high", "low"] as Weight[]).map((w) => (
                      <option key={w} value={w}>
                        {weightName(w)}
                      </option>
                    ))}
                  </select>
                  <span className="flex-1">{tx(x.text)}</span>
                  {x.exists && <span className="badge sev-minor">{t("c'è già")}</span>}
                </label>
              ))}
              {q.unsupported && (
                <p className="mt-1 rounded-md bg-amber-50 p-1.5 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300" data-unsupported>
                  {t("Non diventa una regola:")} {q.unsupported}
                </p>
              )}
            </section>
          ))}
          {answer.unassigned.length > 0 && (
            <section className="rounded-md bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300" data-unassigned>
              <div className="font-medium">{t("Non so di chi sono: aggiungile a mano")}</div>
              <ul className="list-disc pl-5">
                {answer.unassigned.map((u, k) => (
                  <li key={k}>{u}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </Modal>
  );
}
