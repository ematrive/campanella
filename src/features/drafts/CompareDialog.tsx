// Two drafts side by side: who gains and who loses (free days, idle periods, site changes,
// warnings), the rules kept in one and not in the other; the AI can sum it up in words.
import { Check, Loader2, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { t, tn, uiLang } from "../../i18n";
import { aiModel } from "../../lib/aiModel";
import { api, tx, type Comparison, type DraftRow, type TeacherStats } from "../../lib/api";
import { Modal } from "../../lib/Modal";
import { toast } from "../../lib/toast";
import { AiMissing, Sent, useAiConfigured } from "../ai/common";

// For each number, whether more is better for the teacher.
const columns: { key: keyof TeacherStats; label: () => string; more: boolean }[] = [
  { key: "days", label: () => t("Giorni a scuola"), more: false },
  { key: "free", label: () => t("Giorni liberi"), more: true },
  { key: "gaps", label: () => t("Ore buche"), more: false },
  { key: "changes", label: () => t("Cambi di plesso"), more: false },
  { key: "warnings", label: () => t("Avvisi"), more: false },
];

function Cell({ a, b, more }: { a: number; b: number; more: boolean }) {
  if (a === b) return <td className="text-center text-zinc-400">{a}</td>;
  const better = more ? b > a : b < a;
  return (
    <td className={`text-center ${better ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`}>
      {a} → {b}
    </td>
  );
}

export function CompareDialog({ drafts, first, onClose }: { drafts: DraftRow[]; first: number; onClose: () => void }) {
  const configured = useAiConfigured();
  const name = (id: number) => t("Bozza {n}", { n: drafts.findIndex((d) => d.id === id) + 1 });
  const [a, setA] = useState(first);
  const [b, setB] = useState(drafts.find((d) => d.id !== first)?.id ?? first);
  const [c, setC] = useState<Comparison | null>(null);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<{ summary: string; points: string[]; sent: string; model: string } | null>(null);
  useEffect(() => {
    let live = true;
    setSummary(null);
    api.draftsCompare(a, b).then((x) => live && setC(x), (e) => toast(e.message, "error"));
    return () => {
      live = false;
    };
  }, [a, b]);
  const sum = async () => {
    setBusy(true);
    try {
      setSummary(await api.aiCompare(a, b, uiLang(), aiModel()));
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };
  const pick = (value: number, set: (n: number) => void, label: string) => (
    <select aria-label={label} className="field w-36" value={value} onChange={(e) => set(Number(e.target.value))}>
      {drafts.map((d) => (
        <option key={d.id} value={d.id}>
          {name(d.id)}
        </option>
      ))}
    </select>
  );
  return (
    <Modal
      wide
      title={t("Confronta due bozze")}
      onClose={onClose}
      footer={
        <button className="btn btn-primary" onClick={onClose}>
          {t("Chiudi")}
        </button>
      }
    >
      <div className="mb-3 flex items-center gap-2">
        {pick(a, setA, t("Bozza A"))}
        <span className="text-zinc-500">{t("con")}</span>
        {pick(b, setB, t("Bozza B"))}
      </div>
      {c && (
        <div className="space-y-4 text-sm" data-compare>
          <p>
            {t("Avvisi: bloccanti {a1} → {b1}, gravi {a2} → {b2}, lievi {a3} → {b3}.", { a1: c.a.blocking, b1: c.b.blocking, a2: c.a.serious, b2: c.b.serious, a3: c.a.minor, b3: c.b.minor })} {tn(c.moved, "1 lezione in un posto diverso.", "{n} lezioni in un posto diverso.")}
          </p>
          {c.teachers.length === 0 && c.rules.length === 0 ? (
            <p className="text-zinc-500">{t("Per i docenti le due bozze sono uguali.")}</p>
          ) : (
            <>
              {c.teachers.length > 0 && (
                <table className="dtable text-sm" data-compare-teachers>
                  <thead>
                    <tr>
                      <th>{t("Docente")}</th>
                      {columns.map((x) => (
                        <th key={x.key} className="text-center">
                          {x.label()}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {c.teachers.map((r) => (
                      <tr key={r.teacher}>
                        <td>{r.name}</td>
                        {columns.map((x) => (
                          <Cell key={x.key} a={r.a[x.key]} b={r.b[x.key]} more={x.more} />
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {c.rules.length > 0 && (
                <div data-compare-rules>
                  <h3 className="mb-1 font-semibold">{t("Regole rispettate in una sola delle due")}</h3>
                  <div className="flex gap-2 text-xs text-zinc-500">
                    <span className="w-12">A</span>
                    <span className="w-12">B</span>
                  </div>
                  <ul className="space-y-0.5">
                    {c.rules.map((r, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <span className="w-12">{r.a ? <Check className="inline size-4 text-green-600" aria-label={t("rispettata in A")} /> : <X className="inline size-4 text-red-600" aria-label={t("non rispettata in A")} />}</span>
                        <span className="w-12">{r.b ? <Check className="inline size-4 text-green-600" aria-label={t("rispettata in B")} /> : <X className="inline size-4 text-red-600" aria-label={t("non rispettata in B")} />}</span>
                        <span>{tx(r.text)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
          <section>
            <AiMissing configured={configured} />
            <button className="btn" disabled={!configured || busy || a === b} onClick={sum}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} {t("Riassumi con l'AI")}
            </button>
            {summary && (
              <div className="mt-2 space-y-2 rounded-md bg-zinc-50 p-2 dark:bg-zinc-800/50" data-compare-summary>
                <p>{summary.summary}</p>
                <ul className="list-disc pl-5">
                  {summary.points.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
                <Sent sent={summary.sent} model={summary.model} />
              </div>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}
