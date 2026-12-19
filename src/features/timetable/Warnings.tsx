// The warnings of a timetable, most severe first.
import { AlertOctagon, AlertTriangle, Info } from "lucide-react";
import { t } from "../../i18n";
import { tx, type Counts, type Severity, type Violation } from "../../lib/api";

export const sevLabel = (s: Severity) => (s === "blocking" ? t("Bloccante") : s === "serious" ? t("Grave") : t("Lieve"));

export function SevIcon({ s, className = "size-4" }: { s: Severity; className?: string }) {
  if (s === "blocking") return <AlertOctagon className={`${className} text-red-600`} />;
  if (s === "serious") return <AlertTriangle className={`${className} text-amber-600`} />;
  return <Info className={`${className} text-zinc-400`} />;
}

/** "2 bloccanti · 5 gravi · 1 lieve", or "Nessun avviso". */
export function CountBadges({ counts }: { counts: Counts }) {
  if (!counts.blocking && !counts.serious && !counts.minor)
    return (
      <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" data-counts>
        {t("Nessun avviso")}
      </span>
    );
  return (
    <span className="inline-flex flex-wrap gap-1" data-counts>
      {counts.blocking > 0 && <span className="badge sev-blocking">{counts.blocking === 1 ? t("1 bloccante") : t("{n} bloccanti", { n: counts.blocking })}</span>}
      {counts.serious > 0 && <span className="badge sev-serious">{counts.serious === 1 ? t("1 grave") : t("{n} gravi", { n: counts.serious })}</span>}
      {counts.minor > 0 && <span className="badge sev-minor">{counts.minor === 1 ? t("1 lieve") : t("{n} lievi", { n: counts.minor })}</span>}
    </span>
  );
}

export function Warnings({ violations, empty }: { violations: Violation[]; empty?: string }) {
  const list = [...violations].sort((a, b) => rank(b.severity) - rank(a.severity) || b.penalty - a.penalty);
  if (!list.length) return <p className="text-sm text-zinc-500">{empty ?? t("Nessun avviso.")}</p>;
  return (
    <ul className="space-y-1.5" data-warnings>
      {list.map((v, i) => (
        <li key={i} className="flex items-start gap-2 text-sm" data-severity={v.severity}>
          <SevIcon s={v.severity} className="mt-0.5 size-4 shrink-0" />
          <span>
            <span className="sr-only">{sevLabel(v.severity)}: </span>
            {tx(v.text)}
          </span>
        </li>
      ))}
    </ul>
  );
}

const rank = (s: Severity) => (s === "blocking" ? 3 : s === "serious" ? 2 : 1);
