// One week as a table. Plain classes (wk-*) with their own CSS, so the same markup works in
// the app and in the printed page (which has no Tailwind).
import { t } from "../../i18n";
import { clash, hhmm, type Week } from "../../lib/grid";

export const dayNames = () => [t("Lunedì"), t("Martedì"), t("Mercoledì"), t("Giovedì"), t("Venerdì"), t("Sabato")];

export const WEEK_CSS = `
.wk { border-collapse: collapse; width: 100%; table-layout: fixed; font-size: 12px; }
.wk th, .wk td { border: 1px solid #d4d4d8; padding: 3px 5px; vertical-align: top; }
.wk thead th { background: #f4f4f5; font-weight: 600; }
.wk th.wk-time { width: 84px; font-weight: 500; color: #52525b; white-space: nowrap; background: #fafafa; }
.wk td.wk-closed { background: repeating-linear-gradient(45deg, #fafafa, #fafafa 4px, #f4f4f5 4px, #f4f4f5 8px); }
.wk-lesson { line-height: 1.25; }
.wk-lesson + .wk-lesson { margin-top: 3px; border-top: 1px dashed #d4d4d8; padding-top: 3px; }
.wk-subject { font-weight: 600; }
.wk-who { color: #52525b; }
.wk-site { color: #0369a1; font-size: 11px; }
.wk-cont { color: #a1a1aa; }
.wk-support .wk-subject { font-style: italic; font-weight: 500; }
td.wk-clash { background: #fee2e2; }
.wk-unplaced { margin-top: 8px; color: #b91c1c; font-size: 12px; }
`;

export const WEEK_CSS_DARK = `
.dark .wk th, .dark .wk td { border-color: #3f3f46; }
.dark .wk thead th { background: #27272a; }
.dark .wk th.wk-time { background: #18181b; color: #a1a1aa; }
.dark .wk td.wk-closed { background: repeating-linear-gradient(45deg, #18181b, #18181b 4px, #27272a 4px, #27272a 8px); }
.dark .wk-who { color: #a1a1aa; }
.dark .wk-site { color: #7dd3fc; }
.dark td.wk-clash { background: #450a0a; }
`;

export function WeekTable({ week, mode, multiSite }: { week: Week; mode: "class" | "teacher"; multiSite: boolean }) {
  const names = dayNames();
  return (
    <div>
      <table className="wk" data-week>
        <thead>
          <tr>
            <th className="wk-time" />
            {week.days.map((d) => (
              <th key={d}>{names[d]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {week.rows.map((r, i) => (
            <tr key={i}>
              <th className="wk-time">
                {hhmm(r.start)}–{hhmm(r.end)}
              </th>
              {week.days.map((d) => {
                const k = `${d}|${i}`;
                const list = week.cells.get(k) ?? [];
                return (
                  <td key={d} className={week.closed.has(k) ? "wk-closed" : clash(list) ? "wk-clash" : undefined}>
                    {list.map((e, j) => (
                      <div key={j} className={`wk-lesson${e.support ? " wk-support" : ""}`}>
                        <div className={e.cont ? "wk-cont" : "wk-subject"}>{e.subject}</div>
                        {!e.cont && <div className="wk-who">{mode === "class" ? e.teachers : e.classes}</div>}
                        {!e.cont && mode === "teacher" && multiSite && (
                          <div className="wk-site">
                            {e.site}
                            {e.time && ` · ${e.time}`}
                          </div>
                        )}
                      </div>
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {week.unplaced.length > 0 && (
        <div className="wk-unplaced">
          {t("Lezioni senza posto:")} {week.unplaced.join("; ")}
        </div>
      )}
    </div>
  );
}
