// Help with the warnings of the final timetable (or a draft): remedies checked by the solver (a
// rule one step lighter, the timetable solved again from the current one), and the warnings
// explained in plain words by the AI.
import { Loader2, Sparkles, Square, Wrench } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { t, tn, uiLang } from "../../i18n";
import { aiModel } from "../../lib/aiModel";
import { api, tx, type Explanation, type Remedy, type RemedyStatus, type Year } from "../../lib/api";
import { Modal } from "../../lib/Modal";
import { toast } from "../../lib/toast";
import { AiMissing, Sent, useAiConfigured } from "../ai/common";
import { weightName } from "../year/DataView";

function title(r: Remedy) {
  return r.rule && r.to ? t("«{rule}» da {from} a {to}", { rule: tx(r.rule), from: weightName(r.from!).toLowerCase(), to: weightName(r.to).toLowerCase() }) : t("Stesse regole, orario ricalcolato");
}

function Change({ label, from, to }: { label: string; from: number; to: number }) {
  return (
    <span className={to < from ? "text-green-700 dark:text-green-400" : to > from ? "text-red-700 dark:text-red-400" : ""}>
      {label}: {from} → {to}
    </span>
  );
}

export function WarningsHelp({ year, draft, onApplied, onClose }: { year: Year; draft: number | null; onApplied: () => void; onClose: () => void }) {
  const configured = useAiConfigured();
  const [status, setStatus] = useState<RemedyStatus | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [explanation, setExplanation] = useState<Explanation | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const poll = useCallback(async () => {
    try {
      const s = await api.remediesStatus();
      setStatus(s);
      if (s.running) timer.current = window.setTimeout(poll, 400);
      else if (s.error) toast(tx(s.error), "error");
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }, []);
  // A search started before (or still running) shows at once.
  useEffect(() => {
    poll();
    return () => window.clearTimeout(timer.current);
  }, [poll]);

  const search = async () => {
    try {
      await api.remediesStart(year.id, draft);
      setExplanation(null);
      await poll();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const apply = async (i: number) => {
    try {
      await api.remediesApply(year.id, i);
      toast(t("Regola cambiata e nuova bozza creata: la trovi in Bozze."));
      onApplied();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const explain = async () => {
    setExplaining(true);
    try {
      setExplanation(await api.aiExplain(year.id, draft, uiLang(), aiModel()));
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setExplaining(false);
    }
  };
  const done = status && !status.running && status.year === year.id;

  return (
    <Modal
      wide
      title={t("Risolvi gli avvisi")}
      onClose={onClose}
      footer={
        <button className="btn btn-primary" onClick={onClose}>
          {t("Chiudi")}
        </button>
      }
    >
      <section className="mb-6" data-remedies>
        <h3 className="mb-1 font-semibold">{t("Rimedi verificati")}</h3>
        <p className="mb-2 text-sm text-zinc-500">{t("Campanella prova ad alleggerire, una alla volta, le regole che causano gli avvisi bloccanti e gravi e ricalcola l'orario partendo da quello attuale. Mostra solo i cambi che migliorano davvero: nessuno viene applicato senza il tuo «Applica».")}</p>
        {status?.running ? (
          <div className="flex items-center gap-2 text-sm">
            <Loader2 className="size-4 animate-spin" /> {t("Provo {done} di {total}…", { done: Math.min(status.done + 1, status.total), total: status.total })}
            <button className="btn btn-sm" onClick={() => api.remediesCancel()}>
              <Square className="size-3.5" /> {t("Ferma")}
            </button>
          </div>
        ) : (
          <button className="btn" onClick={search}>
            <Wrench className="size-4" /> {done ? t("Cerca di nuovo") : t("Cerca rimedi")}
          </button>
        )}
        {done && status.found.length === 0 && <p className="mt-2 text-sm" data-no-remedy>{status.cancelled ? t("Ricerca fermata.") : t("Nessun rimedio: alleggerire una sola regola non migliora l'orario. Prova la spiegazione qui sotto, o parla con i docenti coinvolti.")}</p>}
        {done && status.found.length > 0 && (
          <ul className="mt-3 space-y-2">
            {status.found.map((r, i) => (
              <li key={i} className="rounded-md border border-zinc-200 p-2 text-sm dark:border-zinc-800" data-remedy>
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <div className="font-medium">{title(r)}</div>
                    <div className="flex flex-wrap gap-x-3 text-xs">
                      <Change label={t("bloccanti")} from={r.before.blocking} to={r.after.blocking} />
                      <Change label={t("gravi")} from={r.before.serious} to={r.after.serious} />
                      <span className="text-zinc-500">{tn(r.moved, "1 lezione spostata", "{n} lezioni spostate")}</span>
                    </div>
                  </div>
                  <button className="btn btn-sm" onClick={() => apply(i)}>
                    {t("Applica")}
                  </button>
                </div>
                {r.solved.length > 0 && (
                  <div className="mt-1 text-xs text-green-700 dark:text-green-400">
                    {t("Si risolve:")} {r.solved.map(tx).join(" · ")}
                  </div>
                )}
                {r.added.length > 0 && (
                  <div className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                    {t("In cambio:")} {r.added.map(tx).join(" · ")}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section data-explanation>
        <h3 className="mb-1 font-semibold">{t("Spiegazione dell'AI")}</h3>
        <AiMissing configured={configured} />
        <p className="mb-2 text-sm text-zinc-500">{t("L'AI legge gli avvisi, le regole dei docenti coinvolti e i rimedi trovati, e spiega a parole cosa succede e cosa puoi fare. I nomi partono come codici.")}</p>
        <button className="btn" disabled={!configured || explaining} onClick={explain}>
          {explaining ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} {t("Spiega gli avvisi")}
        </button>
        {explanation && (
          <div className="mt-3 space-y-3 text-sm">
            <p data-summary>{explanation.summary}</p>
            {explanation.items.map((x, i) => (
              <div key={i} className="rounded-md bg-zinc-50 p-2 dark:bg-zinc-800/50" data-explained>
                <div className="font-medium">{x.warning}</div>
                <p className="mt-0.5">
                  <span className="text-zinc-500">{t("Perché:")}</span> {x.why}
                </p>
                <p className="mt-0.5">
                  <span className="text-zinc-500">{t("Cosa fare:")}</span> {x.advice}
                </p>
              </div>
            ))}
            <Sent sent={explanation.sent} model={explanation.model} />
          </div>
        )}
      </section>
    </Modal>
  );
}
