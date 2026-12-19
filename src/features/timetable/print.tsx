// Printed timetables: one A4 landscape page per class or teacher, opened in the browser, which
// prints them or saves them as PDF.
import { renderToStaticMarkup } from "react-dom/server";
import { t } from "../../i18n";
import type { Problem, Timetable } from "../../lib/api";
import { week, type Mode } from "../../lib/grid";
import { WEEK_CSS, WeekTable } from "./WeekTable";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function printHtml(opts: { school: string; year: string; status: string; problem: Problem; timetable: Timetable; mode: Mode; ids: string[] }): string {
  const { problem, timetable, mode } = opts;
  const multiSite = problem.sites.length > 1;
  const name = (id: string) => (mode === "class" ? problem.classes.find((c) => c.id === id)?.name : problem.teachers.find((x) => x.id === id)?.name) ?? id;
  const siteOf = (id: string) => {
    if (mode !== "class") return "";
    const c = problem.classes.find((x) => x.id === id);
    const s = problem.sites.find((x) => x.id === c?.site);
    return s ? `${s.name}${s.town ? ` (${s.town})` : ""}` : "";
  };
  const pages = opts.ids
    .map((id) => {
      const table = renderToStaticMarkup(<WeekTable week={week(problem, timetable, mode, id)} mode={mode} multiSite={multiSite} />);
      const label = mode === "class" ? t("Classe") : t("Docente");
      return `<section class="page"><header><div><div class="kind">${esc(label)}</div><h1>${esc(name(id))}</h1><div class="sub">${esc(siteOf(id))}</div></div><div class="right">${esc(opts.school)}<br>${esc(t("Anno scolastico {year}", { year: opts.year }))}<br><span class="status">${esc(opts.status)}</span></div></header>${table}</section>`;
    })
    .join("\n");
  const title = mode === "class" ? t("Orario delle classi") : t("Orario dei docenti");
  return `<!doctype html><html lang="${document.documentElement.lang}"><head><meta charset="utf-8"><title>${esc(title)} — ${esc(opts.year)}</title><style>
body { font-family: -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; color: #18181b; margin: 0; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { padding: 18px 22px; page-break-after: always; break-after: page; }
.page:last-child { page-break-after: auto; break-after: auto; }
header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 10px; }
h1 { margin: 0; font-size: 22px; }
.kind { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #71717a; }
.sub { color: #52525b; font-size: 12px; }
.right { text-align: right; font-size: 11px; color: #52525b; }
.status { font-weight: 600; }
${WEEK_CSS}
@media print { @page { size: A4 landscape; margin: 10mm; } .page { padding: 0; } }
</style></head><body>${pages}</body></html>`;
}
