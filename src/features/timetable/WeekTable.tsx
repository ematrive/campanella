// One week as a table. Plain classes (wk-*) with their own CSS, so the same markup works in
// the app and in the printed page (which has no Tailwind).
import { t } from "../../i18n";
import { clash, hhmm, type Entry, type LessonRef, type Week } from "../../lib/grid";

/** Editing by hand: the lesson picked, where it can go (by cell), what to do on a click. */
export interface EditState {
  selected: LessonRef | null;
  /** "day|row" → how the timetable would be with the lesson there. */
  targets: Map<string, "better" | "same" | "worse" | "bad">;
  onPick: (e: LessonRef) => void;
  onTarget: (cell: string) => void;
}

const same = (a: LessonRef | null, b: LessonRef) => !!a && a.activity === b.activity && a.index === b.index;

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

/** Only in the app: editing by hand. */
export const EDIT_CSS = `
.wk-edit .wk-lesson { cursor: pointer; border-radius: 3px; }
.wk-edit .wk-lesson:hover { outline: 2px solid #7dd3fc; }
.wk-edit .wk-lesson.wk-selected { outline: 2px solid #0284c7; background: #e0f2fe; }
.wk-pin { color: #0369a1; font-size: 10px; margin-left: 3px; }
.wk-edit td.wk-better { background: #dcfce7; cursor: pointer; }
.wk-edit td.wk-same { background: #ecfccb; cursor: pointer; }
.wk-edit td.wk-worse { background: #fef3c7; cursor: pointer; }
.wk-edit td.wk-bad { background: #fee2e2; cursor: pointer; }
.wk-edit td.wk-better:hover, .wk-edit td.wk-same:hover, .wk-edit td.wk-worse:hover, .wk-edit td.wk-bad:hover { outline: 2px solid #0284c7; outline-offset: -2px; }
.dark .wk-edit .wk-lesson.wk-selected { background: #082f49; }
.dark .wk-edit td.wk-better { background: #14532d; }
.dark .wk-edit td.wk-same { background: #1a2e05; }
.dark .wk-edit td.wk-worse { background: #451a03; }
.dark .wk-edit td.wk-bad { background: #450a0a; }
.wk-loose { cursor: pointer; text-decoration: underline dotted; }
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

export function WeekTable({ week, mode, multiSite, edit }: { week: Week; mode: "class" | "teacher"; multiSite: boolean; edit?: EditState }) {
  const names = dayNames();
  const lessonClass = (e: Entry) => `wk-lesson${e.support ? " wk-support" : ""}${edit && same(edit.selected, e) ? " wk-selected" : ""}`;
  return (
    <div>
      <table className={`wk${edit ? " wk-edit" : ""}`} data-week>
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
                const target = edit?.targets.get(k);
                const cellClass = target ? `wk-${target}` : week.closed.has(k) ? "wk-closed" : clash(list) ? "wk-clash" : undefined;
                return (
                  <td key={d} className={cellClass} data-cell={k} data-target={target} onClick={target ? () => edit!.onTarget(k) : undefined}>
                    {list.map((e, j) => (
                      <div
                        key={j}
                        className={lessonClass(e)}
                        data-lesson={`${e.activity}|${e.index}`}
                        onClick={
                          edit && !target
                            ? (ev) => {
                                ev.stopPropagation();
                                edit.onPick(e);
                              }
                            : undefined
                        }
                      >
                        <div className={e.cont ? "wk-cont" : "wk-subject"}>
                          {e.subject}
                          {edit && e.pinned && !e.cont && (
                            <span className="wk-pin" title={t("Fissata a mano")}>
                              ●
                            </span>
                          )}
                        </div>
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
        <div className="wk-unplaced" data-unplaced>
          {t("Lezioni senza posto:")}{" "}
          {edit
            ? week.loose.map((l, i) => (
                <span key={i}>
                  {i > 0 && "; "}
                  <span className={`wk-loose${same(edit.selected, l) ? " font-bold" : ""}`} data-lesson={`${l.activity}|${l.index}`} onClick={() => edit.onPick(l)}>
                    {l.label}
                  </span>
                </span>
              ))
            : week.unplaced.join("; ")}
        </div>
      )}
    </div>
  );
}
