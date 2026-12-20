//! Checks a timetable (generated or edited by hand) against the built-in rules and the user's
//! constraints. The result is the list of warnings shown with each draft and the draft's score.
//! The solver's objective counts the same things the same way, so a draft's score here is what
//! the solver minimised.
use std::collections::HashMap;

use serde::Serialize;

use crate::grid::{DAYS, Grid};
use crate::model::*;
use crate::text::{DAY_EN, DAY_IT, Text, hhmm};

/// Penalty of a lesson that could not be placed, and of a clash (two lessons at once).
pub const UNPLACED: i64 = 10_000;
/// Penalty of two lessons of one activity on the same day.
pub const SPREAD: i64 = Weight::High.penalty();

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq, PartialOrd, Ord)]
#[serde(rename_all = "lowercase")]
pub enum Severity {
    Minor,
    Serious,
    Blocking,
}

impl From<Weight> for Severity {
    fn from(w: Weight) -> Self {
        match w {
            Weight::Low => Severity::Minor,
            Weight::High => Severity::Serious,
            Weight::Hard => Severity::Blocking,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct Violation {
    pub severity: Severity,
    /// What was broken: a rule type (`free_days`…) or a built-in check (`unplaced`, `clash`…).
    pub kind: String,
    pub constraint: Option<Id>,
    pub teachers: Vec<Id>,
    pub classes: Vec<Id>,
    pub day: Option<u8>,
    /// How much: periods, days, gaps over the limit.
    pub amount: u32,
    pub penalty: i64,
    pub text: Text,
}

#[derive(Debug, Clone, Serialize, Default)]
pub struct Report {
    pub violations: Vec<Violation>,
    pub score: i64,
}

impl Report {
    pub fn count(&self, s: Severity) -> usize {
        self.violations.iter().filter(|v| v.severity == s).count()
    }
}

/// Start of each lesson, in the order of `Grid::lessons`.
pub type Assignment = Vec<Option<Slot>>;

pub fn assignment_from(grid: &Grid, t: &Timetable) -> Assignment {
    let mut out = vec![None; grid.lessons.len()];
    for p in &t.placements {
        if let Some(&ai) = grid.activity_ix.get(p.activity.as_str())
            && let Some(li) = grid.lessons.iter().position(|l| l.activity == ai && l.index == p.index)
        {
            out[li] = p.slot;
        }
    }
    out
}

pub fn timetable_from(grid: &Grid, a: &Assignment, pinned: &[bool]) -> Timetable {
    Timetable {
        placements: grid
            .lessons
            .iter()
            .enumerate()
            .map(|(i, l)| Placement { activity: grid.p.activities[l.activity].id.clone(), index: l.index, slot: a[i], pinned: pinned.get(i).copied().unwrap_or(false) })
            .collect(),
    }
}

/// What a teacher does in one day: busy period indexes (any site) and lessons in time order.
#[derive(Default, Clone)]
pub struct TeacherDay {
    pub busy: Vec<bool>,
    /// (start, end, site, lesson)
    pub lessons: Vec<(u16, u16, usize, usize)>,
}

impl TeacherDay {
    pub fn periods(&self) -> u32 {
        self.busy.iter().filter(|&&b| b).count() as u32
    }
    pub fn works(&self) -> bool {
        self.busy.iter().any(|&b| b)
    }
    /// Idle periods between the first and the last busy one.
    pub fn gaps(&self) -> u32 {
        let first = self.busy.iter().position(|&b| b);
        let last = self.busy.iter().rposition(|&b| b);
        match (first, last) {
            (Some(f), Some(l)) => self.busy[f..=l].iter().filter(|&&b| !b).count() as u32,
            _ => 0,
        }
    }
    pub fn longest_run(&self) -> u32 {
        let (mut best, mut run) = (0, 0);
        for &b in &self.busy {
            run = if b { run + 1 } else { 0 };
            best = best.max(run);
        }
        best
    }
    pub fn site_changes(&self) -> u32 {
        self.lessons.windows(2).filter(|w| w[0].2 != w[1].2).count() as u32
    }
}

pub fn teacher_days(grid: &Grid, a: &Assignment) -> Vec<[TeacherDay; DAYS]> {
    let mut out: Vec<[TeacherDay; DAYS]> = (0..grid.p.teachers.len())
        .map(|_| std::array::from_fn(|_| TeacherDay { busy: vec![false; grid.max_periods], lessons: Vec::new() }))
        .collect();
    for (t, lessons) in grid.teacher_lessons.iter().enumerate() {
        for &li in lessons {
            let Some(s) = a[li] else { continue };
            let l = &grid.lessons[li];
            let day = &mut out[t][s.day as usize];
            for q in s.period..s.period + l.len {
                day.busy[grid.axis[t][&(l.site, s.day, q)] as usize] = true;
            }
            let (from, to) = grid.span(li, s);
            day.lessons.push((from, to, l.site, li));
        }
        for d in out[t].iter_mut() {
            d.lessons.sort();
        }
    }
    out
}

pub fn evaluate(grid: &Grid, a: &Assignment) -> Report {
    let p = grid.p;
    let mut v: Vec<Violation> = Vec::new();
    let tid = |t: usize| p.teachers[t].id.clone();
    let tname = |t: usize| p.teachers[t].name.as_str();
    let lesson_classes = |li: usize| grid.act_classes[grid.lessons[li].activity].iter().map(|&c| p.classes[c].id.clone()).collect::<Vec<_>>();
    let lesson_teachers = |li: usize| grid.act_teachers[grid.lessons[li].activity].iter().map(|&t| p.teachers[t].id.clone()).collect::<Vec<_>>();

    // Lessons not placed.
    for (li, s) in a.iter().enumerate() {
        if s.is_none() {
            let n = grid.lesson_name(li);
            v.push(Violation {
                severity: Severity::Blocking,
                kind: "unplaced".into(),
                constraint: None,
                teachers: lesson_teachers(li),
                classes: lesson_classes(li),
                day: None,
                amount: grid.lessons[li].len as u32,
                penalty: UNPLACED,
                text: Text::new(format!("{n}: lezione non collocata"), format!("{n}: lesson not placed")),
            });
        }
    }

    // Classes: main lessons never overlap, open periods all covered.
    let mut class_cells: HashMap<(usize, Slot), Vec<usize>> = HashMap::new();
    let mut resource_cells: HashMap<(usize, Slot), Vec<usize>> = HashMap::new();
    for (li, s) in a.iter().enumerate() {
        let Some(s) = s else { continue };
        let l = &grid.lessons[li];
        let main = p.activities[l.activity].kind == ActivityKind::Main;
        for q in s.period..s.period + l.len {
            let cell = Slot { day: s.day, period: q };
            if main {
                for &c in &grid.act_classes[l.activity] {
                    class_cells.entry((c, cell)).or_default().push(li);
                }
            }
            if let Some(r) = grid.act_resource[l.activity] {
                resource_cells.entry((r, cell)).or_default().push(li);
            }
        }
    }
    let mut cells: Vec<_> = class_cells.iter().filter(|(_, ls)| ls.len() > 1).collect();
    cells.sort_by_key(|((c, s), _)| (*c, s.day, s.period));
    for ((c, s), ls) in cells {
        let names = ls.iter().map(|&l| grid.lesson_name(l)).collect::<Vec<_>>().join(", ");
        v.push(Violation {
            severity: Severity::Blocking,
            kind: "class_clash".into(),
            constraint: None,
            teachers: vec![],
            classes: vec![p.classes[*c].id.clone()],
            day: Some(s.day),
            amount: 1,
            penalty: UNPLACED,
            text: Text::new(
                format!("Classe {}: {} ora {} sovrapposte ({names})", p.classes[*c].name, DAY_IT[s.day as usize], s.period + 1),
                format!("Class {}: {} period {} overlapping ({names})", p.classes[*c].name, DAY_EN[s.day as usize], s.period + 1),
            ),
        });
    }
    for (ci, c) in p.classes.iter().enumerate() {
        let mut free: Vec<Slot> = grid.class_open[ci].iter().filter(|s| !class_cells.contains_key(&(ci, **s))).copied().collect();
        if free.is_empty() {
            continue;
        }
        free.sort_by_key(|s| (s.day, s.period));
        let list = |days: &[&str; 6]| free.iter().map(|s| format!("{} {}", days[s.day as usize], s.period + 1)).collect::<Vec<_>>().join(", ");
        v.push(Violation {
            severity: Severity::Blocking,
            kind: "uncovered".into(),
            constraint: None,
            teachers: vec![],
            classes: vec![c.id.clone()],
            day: None,
            amount: free.len() as u32,
            penalty: 0,
            text: Text::new(format!("Classe {}: ore scoperte ({})", c.name, list(&DAY_IT)), format!("Class {}: periods without a teacher ({})", c.name, list(&DAY_EN))),
        });
    }
    let mut rcells: Vec<_> = resource_cells.iter().filter(|(_, ls)| ls.len() > 1).collect();
    rcells.sort_by_key(|((r, s), _)| (*r, s.day, s.period));
    for ((r, s), ls) in rcells {
        let names = ls.iter().map(|&l| grid.lesson_name(l)).collect::<Vec<_>>().join(", ");
        v.push(Violation {
            severity: Severity::Blocking,
            kind: "resource_clash".into(),
            constraint: None,
            teachers: vec![],
            classes: ls.iter().flat_map(|&l| lesson_classes(l)).collect(),
            day: Some(s.day),
            amount: 1,
            penalty: UNPLACED,
            text: Text::new(
                format!("{}: {} ora {} usata da più classi ({names})", p.resources[*r].name, DAY_IT[s.day as usize], s.period + 1),
                format!("{}: {} period {} used by several classes ({names})", p.resources[*r].name, DAY_EN[s.day as usize], s.period + 1),
            ),
        });
    }

    // Lessons of one activity on the same day.
    for (ai, act) in p.activities.iter().enumerate() {
        if !act.spread {
            continue;
        }
        let mut per_day = [0u32; DAYS];
        for (li, l) in grid.lessons.iter().enumerate() {
            if l.activity == ai
                && let Some(s) = a[li]
            {
                per_day[s.day as usize] += 1;
            }
        }
        for (d, &n) in per_day.iter().enumerate() {
            if n > 1 {
                let cl = class_names(grid, ai);
                v.push(Violation {
                    severity: Severity::Serious,
                    kind: "spread".into(),
                    constraint: None,
                    teachers: grid.act_teachers[ai].iter().map(|&t| tid(t)).collect(),
                    classes: grid.act_classes[ai].iter().map(|&c| p.classes[c].id.clone()).collect(),
                    day: Some(d as u8),
                    amount: n - 1,
                    penalty: SPREAD * (n as i64 - 1),
                    text: Text::new(format!("{} {cl}: {n} lezioni di {}", act.subject, DAY_IT[d]), format!("{} {cl}: {n} lessons on {}", act.subject, DAY_EN[d])),
                });
            }
        }
    }

    // Teachers: two lessons at once, or not enough time to change site.
    let days = teacher_days(grid, a);
    for (t, week) in days.iter().enumerate() {
        for (d, day) in week.iter().enumerate() {
            for (i, x) in day.lessons.iter().enumerate() {
                for y in &day.lessons[i + 1..] {
                    let travel = grid.travel(x.2, y.2);
                    if x.1 + travel > y.0 && y.1 + travel > x.0 {
                        let same_time = x.1 > y.0 && y.1 > x.0;
                        let (n1, n2) = (grid.lesson_name(x.3), grid.lesson_name(y.3));
                        let text = if same_time {
                            Text::new(format!("{}: {} due lezioni insieme ({n1} e {n2})", tname(t), DAY_IT[d]), format!("{}: {} two lessons at once ({n1} and {n2})", tname(t), DAY_EN[d]))
                        } else {
                            Text::new(
                                format!("{}: {} non c'è tempo per spostarsi da {} a {} ({travel} min)", tname(t), DAY_IT[d], p.sites[x.2].name, p.sites[y.2].name),
                                format!("{}: {} no time to go from {} to {} ({travel} min)", tname(t), DAY_EN[d], p.sites[x.2].name, p.sites[y.2].name),
                            )
                        };
                        v.push(Violation {
                            severity: Severity::Blocking,
                            kind: if same_time { "teacher_clash" } else { "travel" }.into(),
                            constraint: None,
                            teachers: vec![tid(t)],
                            classes: vec![],
                            day: Some(d as u8),
                            amount: 1,
                            penalty: UNPLACED,
                            text,
                        });
                    }
                }
            }
        }
    }

    // The user's rules.
    for c in &p.constraints {
        let Some(&t) = grid.teacher_ix.get(c.rule.teacher().as_str()) else { continue };
        let week = &days[t];
        let w = c.weight;
        let mut push = |day: Option<u8>, amount: u32, text: Text| {
            if amount > 0 {
                v.push(Violation {
                    severity: w.into(),
                    kind: rule_kind(&c.rule).into(),
                    constraint: Some(c.id.clone()),
                    teachers: vec![tid(t)],
                    classes: vec![],
                    day,
                    amount,
                    penalty: w.penalty() * amount as i64,
                    text,
                });
            }
        };
        let n = tname(t);
        match &c.rule {
            Rule::Unavailable { day, from, to, .. } => {
                let amount = unavailable_overlap(grid, a, t, *day, *from, *to);
                let (f, e) = (from.map(hhmm).unwrap_or_default(), to.map(hhmm).unwrap_or_default());
                let window_it = if from.is_some() || to.is_some() { format!(" {f}–{e}") } else { String::new() };
                push(Some(*day), amount, Text::new(format!("{n}: lezioni {}{window_it}, quando non è disponibile ({})", DAY_IT[*day as usize], plural(amount, "ora", "ore")), format!("{n}: lessons on {}{window_it}, when unavailable ({})", DAY_EN[*day as usize], plural(amount, "period", "periods"))));
            }
            Rule::FreeDays { count, days: allowed, .. } => {
                let free = grid.teacher_open_days(t).into_iter().filter(|&d| (allowed.is_empty() || allowed.contains(&(d as u8))) && !week[d].works()).count() as u32;
                let missing = (*count as u32).saturating_sub(free);
                push(None, missing, Text::new(format!("{n}: {} invece di {count}", plural(free, "giorno libero", "giorni liberi")), format!("{n}: {} instead of {count}", plural(free, "free day", "free days"))));
            }
            Rule::MaxDailyPeriods { max, .. } => {
                for (d, day) in week.iter().enumerate() {
                    let over = day.periods().saturating_sub(*max as u32);
                    push(Some(d as u8), over, Text::new(format!("{n}: {} ore {} (massimo {max})", day.periods(), DAY_IT[d]), format!("{n}: {} periods on {} (at most {max})", day.periods(), DAY_EN[d])));
                }
            }
            Rule::MinDailyPeriods { min, .. } => {
                for (d, day) in week.iter().enumerate() {
                    let under = if day.works() { (*min as u32).saturating_sub(day.periods()) } else { 0 };
                    push(Some(d as u8), under, Text::new(format!("{n}: solo {} {} (almeno {min})", plural(day.periods(), "ora", "ore"), DAY_IT[d]), format!("{n}: only {} periods on {} (at least {min})", day.periods(), DAY_EN[d])));
                }
            }
            Rule::MaxWeeklyGaps { max, .. } => {
                let gaps: u32 = week.iter().map(|d| d.gaps()).sum();
                push(None, gaps.saturating_sub(*max as u32), Text::new(format!("{n}: {} nella settimana (massimo {max})", plural(gaps, "ora buca", "ore buche")), format!("{n}: {} in the week (at most {max})", plural(gaps, "idle period", "idle periods"))));
            }
            Rule::MaxConsecutive { max, .. } => {
                for (d, day) in week.iter().enumerate() {
                    let run = day.longest_run();
                    push(Some(d as u8), consecutive_excess(&day.busy, *max as u32), Text::new(format!("{n}: {run} ore di fila {} (massimo {max})", DAY_IT[d]), format!("{n}: {run} periods in a row on {} (at most {max})", DAY_EN[d])));
                }
            }
            Rule::MaxSiteChanges { max, .. } => {
                for (d, day) in week.iter().enumerate() {
                    let ch = day.site_changes();
                    push(Some(d as u8), ch.saturating_sub(*max as u32), Text::new(format!("{n}: {} di plesso {} (massimo {max})", plural(ch, "cambio", "cambi"), DAY_IT[d]), format!("{n}: {} on {} (at most {max})", plural(ch, "site change", "site changes"), DAY_EN[d])));
                }
            }
        }
    }

    v.sort_by(|x, y| y.severity.cmp(&x.severity).then(y.penalty.cmp(&x.penalty)));
    let score = v.iter().map(|x| x.penalty).sum();
    Report { violations: v, score }
}

fn class_names(grid: &Grid, ai: usize) -> String {
    crate::grid::class_names(grid.p, &grid.act_classes[ai])
}

pub fn rule_kind(r: &Rule) -> &'static str {
    match r {
        Rule::Unavailable { .. } => "unavailable",
        Rule::FreeDays { .. } => "free_days",
        Rule::MaxDailyPeriods { .. } => "max_daily",
        Rule::MinDailyPeriods { .. } => "min_daily",
        Rule::MaxWeeklyGaps { .. } => "max_gaps",
        Rule::MaxConsecutive { .. } => "max_consecutive",
        Rule::MaxSiteChanges { .. } => "max_site_changes",
    }
}

/// Whether period `q` of the site overlaps the window (whole day without bounds).
pub fn in_window(p: Period, from: Option<u16>, to: Option<u16>) -> bool {
    let from = from.unwrap_or(0);
    let to = to.unwrap_or(24 * 60);
    p.start < to && p.end > from
}

fn unavailable_overlap(grid: &Grid, a: &Assignment, t: usize, day: u8, from: Option<u16>, to: Option<u16>) -> u32 {
    let mut n = 0;
    for &li in &grid.teacher_lessons[t] {
        let Some(s) = a[li] else { continue };
        if s.day != day {
            continue;
        }
        let l = &grid.lessons[li];
        n += (s.period..s.period + l.len).filter(|&q| in_window(grid.period(l.site, day, q), from, to)).count() as u32;
    }
    n
}

/// For each window of `max + 1` periods all busy, one unit: the same count the solver uses.
pub fn consecutive_excess(busy: &[bool], max: u32) -> u32 {
    let w = max as usize + 1;
    if busy.len() < w {
        return 0;
    }
    busy.windows(w).filter(|x| x.iter().all(|&b| b)).count() as u32
}

/// "1 ora", "3 ore".
fn plural(n: impl Into<u64>, one: &str, many: &str) -> String {
    let n = n.into();
    format!("{n} {}", if n == 1 { one } else { many })
}
