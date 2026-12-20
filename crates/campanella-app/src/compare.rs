//! Two timetables side by side (no AI): for each teacher, days at school, free days, idle
//! periods, site changes and warnings; the rules kept in one and not in the other; the lessons in
//! another place. Only what differs is listed.
use orario_core::eval::{Report, Severity, assignment_from, evaluate, teacher_days};
use orario_core::grid::Grid;
use orario_core::model::{Problem, Timetable};
use orario_core::text::Text;
use serde::Serialize;

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
pub struct TeacherStats {
    /// Days with lessons.
    pub days: u32,
    /// Days the teacher's sites are open and they have no lessons.
    pub free: u32,
    /// Idle periods in the week.
    pub gaps: u32,
    /// Site changes in the week.
    pub changes: u32,
    /// Blocking and serious warnings about the teacher.
    pub warnings: u32,
}

#[derive(Debug, Clone, Serialize)]
pub struct TeacherRow {
    pub teacher: String,
    pub name: String,
    pub a: TeacherStats,
    pub b: TeacherStats,
}

#[derive(Debug, Clone, Serialize)]
pub struct RuleRow {
    pub text: Text,
    /// Kept in A, kept in B.
    pub a: bool,
    pub b: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct Comparison {
    pub a: crate::remedies::Counts,
    pub b: crate::remedies::Counts,
    pub moved: usize,
    pub teachers: Vec<TeacherRow>,
    pub rules: Vec<RuleRow>,
}

fn stats(grid: &Grid, report: &Report, t: &Timetable) -> Vec<TeacherStats> {
    let a = assignment_from(grid, t);
    let days = teacher_days(grid, &a);
    grid.p
        .teachers
        .iter()
        .enumerate()
        .map(|(ti, teacher)| {
            let week = &days[ti];
            let open = grid.teacher_open_days(ti);
            TeacherStats {
                days: week.iter().filter(|d| d.works()).count() as u32,
                free: open.iter().filter(|&&d| !week[d].works()).count() as u32,
                gaps: week.iter().map(|d| d.gaps()).sum(),
                changes: week.iter().map(|d| d.site_changes()).sum(),
                warnings: report.violations.iter().filter(|v| v.severity >= Severity::Serious && v.teachers.contains(&teacher.id)).count() as u32,
            }
        })
        .collect()
}

pub fn compare(p: &Problem, a: &Timetable, b: &Timetable) -> Comparison {
    let grid = Grid::new(p);
    let (ra, rb) = (evaluate(&grid, &assignment_from(&grid, a)), evaluate(&grid, &assignment_from(&grid, b)));
    let (sa, sb) = (stats(&grid, &ra, a), stats(&grid, &rb, b));
    let mut teachers: Vec<TeacherRow> = p
        .teachers
        .iter()
        .enumerate()
        .filter(|(i, _)| sa[*i] != sb[*i])
        .map(|(i, t)| TeacherRow { teacher: t.id.clone(), name: t.name.clone(), a: sa[i], b: sb[i] })
        .collect();
    teachers.sort_by(|x, y| x.name.cmp(&y.name));
    let broken = |r: &Report, id: &str| r.violations.iter().any(|v| v.constraint.as_deref() == Some(id));
    let rules = p
        .constraints
        .iter()
        .filter(|c| broken(&ra, &c.id) != broken(&rb, &c.id))
        .map(|c| RuleRow { text: orario_core::describe::rule(p, c), a: !broken(&ra, &c.id), b: !broken(&rb, &c.id) })
        .collect();
    let slot = |t: &Timetable, x: &orario_core::model::Placement| t.placements.iter().find(|y| y.activity == x.activity && y.index == x.index).and_then(|y| y.slot);
    let moved = a.placements.iter().filter(|x| slot(b, x) != x.slot).count();
    Comparison { a: crate::remedies::counts(&ra), b: crate::remedies::counts(&rb), moved, teachers, rules }
}
