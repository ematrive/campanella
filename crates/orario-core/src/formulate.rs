//! The timetable as a linear model: one 0/1 variable per (lesson, possible start).
//!
//! Clashes (class, resource, teacher, travel) are hard. Everything else, including the user's
//! hard rules, is a penalty in the objective with the same weights as `eval.rs`: so the solver
//! always returns a draft, and a rule it had to break shows up as a warning.
use std::collections::HashMap;

use crate::eval::{Assignment, SPREAD, UNPLACED, in_window};
use crate::grid::{DAYS, Grid};
use crate::lin::{Model, Var};
use crate::model::*;

/// Every penalty is multiplied by this inside the solver, to leave room for small tie-breakers
/// (variety between drafts) that never outweigh a real preference.
pub const SCALE: i64 = 100;

#[derive(Debug, Clone, Default)]
pub struct Options {
    /// Lessons kept where they are (edited by hand).
    pub pinned: Vec<Option<Slot>>,
    /// Earlier drafts: a lesson in the same place as there costs a little, so drafts differ.
    pub avoid: Vec<Assignment>,
    /// Random tie-breakers (0 = none).
    pub seed: u64,
    /// Every lesson must be placed (much stronger for the solver; if no timetable exists, the
    /// relaxed model is solved next).
    pub strict: bool,
    /// Mid-year changes: where each lesson was, and what moving it costs (in solver units).
    /// Not a rule: it only steers the solver towards the fewest changes, like `avoid`.
    pub keep: Vec<Option<(Slot, i64)>>,
    /// Where to start the search from (the timetable being changed).
    pub hint: Assignment,
}

pub struct Formulation {
    pub model: Model,
    /// x variables of each lesson, aligned with `Lesson::starts`.
    pub x: Vec<Vec<Var>>,
}

impl Formulation {
    pub fn assignment(&self, grid: &Grid, values: &[i64]) -> Assignment {
        self.x
            .iter()
            .enumerate()
            .map(|(li, xs)| xs.iter().position(|v| values[v.0 as usize] == 1).map(|k| grid.lessons[li].starts[k]))
            .collect()
    }
}

/// A sum of 0/1 variables known to be at most 1, kept as a single variable when possible.
#[derive(Clone, Copy)]
enum Busy {
    Never,
    Var(Var),
}

pub fn formulate(grid: &Grid, opt: &Options) -> Formulation {
    let p = grid.p;
    let mut m = Model::default();
    let mut rng = Rng(opt.seed.wrapping_mul(0x9E37_79B9_7F4A_7C15) | 1);

    // Placement variables.
    let mut x: Vec<Vec<Var>> = Vec::with_capacity(grid.lessons.len());
    for (li, l) in grid.lessons.iter().enumerate() {
        let xs: Vec<Var> = l.starts.iter().map(|_| m.bool()).collect();
        let u = m.bool();
        let mut sum: Vec<(i64, Var)> = xs.iter().map(|&v| (1, v)).collect();
        sum.push((1, u));
        m.eq(sum, 1);
        m.minimise(UNPLACED * SCALE, u);
        if opt.strict {
            m.fix(u, 0);
        }
        if let Some(Some(s)) = opt.hint.get(li) {
            m.hint.push((u, 0));
            m.hint.extend(l.starts.iter().zip(&xs).map(|(t, &v)| (v, i64::from(t == s))));
        }
        if let Some(Some(s)) = opt.pinned.get(li)
            && let Some(k) = l.starts.iter().position(|t| t == s)
        {
            m.fix(xs[k], 1);
        }
        for (k, s) in l.starts.iter().enumerate() {
            let mut c = 0;
            if opt.seed != 0 {
                c += (rng.next() % 4) as i64;
            }
            c += opt.avoid.iter().filter(|a| a.get(li) == Some(&Some(*s))).count() as i64;
            if let Some(Some((was, cost))) = opt.keep.get(li)
                && was != s
            {
                c += cost;
            }
            m.minimise(c, xs[k]);
        }
        x.push(xs);
    }

    // What covers each cell: (lesson, start index) pairs.
    let covering = |li: usize, day: u8, period: u8| -> Vec<usize> {
        let l = &grid.lessons[li];
        l.starts.iter().enumerate().filter(|(_, s)| s.day == day && s.period <= period && period < s.period + l.len).map(|(k, _)| k).collect()
    };

    // Classes and resources: at most one main lesson per cell.
    let mut class_cells: HashMap<(usize, Slot), Vec<(i64, Var)>> = HashMap::new();
    let mut resource_cells: HashMap<(usize, Slot), Vec<(i64, Var)>> = HashMap::new();
    for (li, l) in grid.lessons.iter().enumerate() {
        let main = p.activities[l.activity].kind == ActivityKind::Main;
        for (k, s) in l.starts.iter().enumerate() {
            for q in s.period..s.period + l.len {
                let cell = Slot { day: s.day, period: q };
                if main {
                    for &c in &grid.act_classes[l.activity] {
                        class_cells.entry((c, cell)).or_default().push((1, x[li][k]));
                    }
                }
                if let Some(r) = grid.act_resource[l.activity] {
                    resource_cells.entry((r, cell)).or_default().push((1, x[li][k]));
                }
            }
        }
    }
    for (_, terms) in class_cells.into_iter().chain(resource_cells) {
        if terms.len() > 1 {
            m.le(terms, 1);
        }
    }

    // Teachers: busy per site and period, then on the teacher's day axis (`Grid::axis`).
    let np = grid.max_periods;
    let mut busy: Vec<[Vec<Busy>; DAYS]> = Vec::new();
    let mut site_busy: Vec<HashMap<(usize, u8, u8), Var>> = Vec::new();
    for t in 0..p.teachers.len() {
        let mut week: [Vec<Busy>; DAYS] = std::array::from_fn(|_| vec![Busy::Never; np]);
        // (site, day, period) -> busy; at most one lesson of the teacher per site period.
        let mut site_period: HashMap<(usize, u8, u8), Var> = HashMap::new();
        let mut on_axis: HashMap<(u8, u8), Vec<Var>> = HashMap::new();
        let mut site_axis: HashMap<(usize, u8, u8), Vec<Var>> = HashMap::new();
        for &s in &grid.teacher_sites[t] {
            for (d, periods) in p.sites[s].days.iter().enumerate() {
                let d = d as u8;
                for q in 0..periods.len() as u8 {
                    let terms: Vec<(i64, Var)> = grid.teacher_lessons[t]
                        .iter()
                        .filter(|&&li| grid.lessons[li].site == s)
                        .flat_map(|&li| covering(li, d, q).into_iter().map(move |k| (li, k)))
                        .map(|(li, k)| (1, x[li][k]))
                        .collect();
                    if terms.is_empty() {
                        continue;
                    }
                    let v = single_or_sum(&mut m, terms);
                    site_period.insert((s, d, q), v);
                    let a = grid.axis[t][&(s, d, q)];
                    on_axis.entry((d, a)).or_default().push(v);
                    site_axis.entry((s, d, a)).or_default().push(v);
                }
            }
        }
        // busy on the axis = OR of the site periods mapped there.
        for ((d, q), vs) in on_axis {
            week[d as usize][q as usize] = Busy::Var(or(&mut m, &vs));
        }
        let per_site: HashMap<(usize, u8, u8), Var> = site_axis.into_iter().map(|(k, vs)| (k, or(&mut m, &vs))).collect();
        // Different sites: overlapping in time or too close to travel.
        if grid.teacher_sites[t].len() > 1 {
            let keys: Vec<_> = site_period.keys().copied().collect();
            for &(s1, d1, q1) in &keys {
                for &(s2, d2, q2) in &keys {
                    if d1 != d2 || s1 >= s2 {
                        continue;
                    }
                    if grid.periods_clash(s1, grid.period(s1, d1, q1), s2, grid.period(s2, d2, q2)) {
                        m.le(vec![(1, site_period[&(s1, d1, q1)]), (1, site_period[&(s2, d2, q2)])], 1);
                    }
                }
            }
        }
        busy.push(week);
        site_busy.push(per_site);
    }

    // Lessons of one activity on different days.
    for (ai, a) in p.activities.iter().enumerate() {
        if !a.spread || a.lessons.len() < 2 {
            continue;
        }
        let ls: Vec<usize> = (0..grid.lessons.len()).filter(|&li| grid.lessons[li].activity == ai).collect();
        for d in 0..DAYS as u8 {
            let terms: Vec<(i64, Var)> = ls.iter().flat_map(|&li| grid.lessons[li].starts.iter().enumerate().filter(move |(_, s)| s.day == d).map(move |(k, _)| (li, k))).map(|(li, k)| (1, x[li][k])).collect();
            if terms.len() > 1 {
                let s = m.int(0, ls.len() as i64);
                let mut t = terms;
                t.push((-1, s));
                m.le(t, 1);
                m.minimise(SPREAD * SCALE, s);
            }
        }
    }

    // The user's rules.
    let mut works: HashMap<(usize, usize), Var> = HashMap::new();
    let mut work_var = |m: &mut Model, t: usize, d: usize, busy: &[[Vec<Busy>; DAYS]]| -> Option<Var> {
        if let Some(&v) = works.get(&(t, d)) {
            return Some(v);
        }
        let bs: Vec<Var> = busy[t][d].iter().filter_map(|b| if let Busy::Var(v) = b { Some(*v) } else { None }).collect();
        if bs.is_empty() {
            return None;
        }
        let w = m.bool();
        for b in bs {
            m.le(vec![(1, b), (-1, w)], 0);
        }
        works.insert((t, d), w);
        Some(w)
    };
    for c in &p.constraints {
        let Some(&t) = grid.teacher_ix.get(c.rule.teacher().as_str()) else { continue };
        let pen = c.weight.penalty() * SCALE;
        let day_vars = |d: usize| -> Vec<Var> { busy[t][d].iter().filter_map(|b| if let Busy::Var(v) = b { Some(*v) } else { None }).collect() };
        match &c.rule {
            Rule::Unavailable { day, from, to, .. } => {
                for &li in &grid.teacher_lessons[t] {
                    let l = &grid.lessons[li];
                    for (k, s) in l.starts.iter().enumerate() {
                        if s.day != *day {
                            continue;
                        }
                        let n = (s.period..s.period + l.len).filter(|&q| in_window(grid.period(l.site, s.day, q), *from, *to)).count() as i64;
                        m.minimise(pen * n, x[li][k]);
                    }
                }
            }
            Rule::FreeDays { count, days, .. } => {
                let allowed: Vec<usize> = grid.teacher_open_days(t).into_iter().filter(|d| days.is_empty() || days.contains(&(*d as u8))).collect();
                // s >= count - free, free = |allowed| - sum(works)
                let s = m.int(0, *count as i64);
                let mut terms = vec![(1, s)];
                // A day with no possible lesson has no variable: it is always free.
                for &d in &allowed {
                    if let Some(w) = work_var(&mut m, t, d, &busy) {
                        terms.push((-1, w));
                    }
                }
                m.add(terms, Some(*count as i64 - allowed.len() as i64), None);
                m.minimise(pen, s);
            }
            Rule::MaxDailyPeriods { max, .. } => {
                for d in 0..DAYS {
                    let bs = day_vars(d);
                    if bs.len() > *max as usize {
                        let s = m.int(0, bs.len() as i64);
                        let mut terms: Vec<(i64, Var)> = bs.into_iter().map(|b| (1, b)).collect();
                        terms.push((-1, s));
                        m.le(terms, *max as i64);
                        m.minimise(pen, s);
                    }
                }
            }
            Rule::MinDailyPeriods { min, .. } => {
                for d in 0..DAYS {
                    let bs = day_vars(d);
                    let Some(w) = work_var(&mut m, t, d, &busy) else { continue };
                    let s = m.int(0, *min as i64);
                    let mut terms: Vec<(i64, Var)> = bs.into_iter().map(|b| (-1, b)).collect();
                    terms.push((*min as i64, w));
                    terms.push((-1, s));
                    m.le(terms, 0);
                    m.minimise(pen, s);
                }
            }
            Rule::MaxWeeklyGaps { max, .. } => {
                let mut gaps: Vec<(i64, Var)> = Vec::new();
                for d in 0..DAYS {
                    let row = &busy[t][d];
                    if row.iter().all(|b| matches!(b, Busy::Never)) {
                        continue;
                    }
                    // a[q]: busy at q or before; z[q]: busy at q or after.
                    let a: Vec<Var> = (0..np).map(|_| m.bool()).collect();
                    let z: Vec<Var> = (0..np).map(|_| m.bool()).collect();
                    for q in 0..np {
                        if q > 0 {
                            m.le(vec![(1, a[q - 1]), (-1, a[q])], 0);
                        }
                        if q + 1 < np {
                            m.le(vec![(1, z[q + 1]), (-1, z[q])], 0);
                        }
                        if let Busy::Var(b) = row[q] {
                            m.le(vec![(1, b), (-1, a[q])], 0);
                            m.le(vec![(1, b), (-1, z[q])], 0);
                        }
                    }
                    for q in 1..np.saturating_sub(1) {
                        // g >= a[q] + z[q] - 1 - busy[q]
                        let g = m.bool();
                        let mut terms = vec![(1, a[q]), (1, z[q]), (-1, g)];
                        if let Busy::Var(b) = row[q] {
                            terms.push((-1, b));
                        }
                        m.le(terms, 1);
                        gaps.push((1, g));
                    }
                }
                if !gaps.is_empty() {
                    let s = m.int(0, gaps.len() as i64);
                    gaps.push((-1, s));
                    m.le(gaps, *max as i64);
                    m.minimise(pen, s);
                }
            }
            Rule::MaxConsecutive { max, .. } => {
                let w = *max as usize + 1;
                for d in 0..DAYS {
                    let row = &busy[t][d];
                    for start in 0..np.saturating_sub(w - 1) {
                        let win: Vec<Var> = row[start..start + w].iter().filter_map(|b| if let Busy::Var(v) = b { Some(*v) } else { None }).collect();
                        if win.len() == w {
                            let s = m.bool();
                            let mut terms: Vec<(i64, Var)> = win.into_iter().map(|b| (1, b)).collect();
                            terms.push((-1, s));
                            m.le(terms, *max as i64);
                            m.minimise(pen, s);
                        }
                    }
                }
            }
            Rule::MaxSiteChanges { max, .. } => {
                let sites = &grid.teacher_sites[t];
                if sites.len() <= 1 {
                    continue;
                }
                for d in 0..DAYS as u8 {
                    // cur[s][q]: the last site the teacher was at, up to period q, is s.
                    // A change happens at q when busy at s and the last site before was another.
                    let sb = |s: usize, q: usize| site_busy[t].get(&(s, d, q as u8)).copied();
                    if !(0..np).any(|q| sites.iter().any(|&s| sb(s, q).is_some())) {
                        continue;
                    }
                    let cur: Vec<Vec<Var>> = sites.iter().map(|_| (0..np).map(|_| m.bool()).collect()).collect();
                    let mut changes: Vec<(i64, Var)> = Vec::new();
                    for q in 0..np {
                        m.le(cur.iter().map(|c| (1, c[q])).collect(), 1);
                        for (i, &s) in sites.iter().enumerate() {
                            if let Some(b) = sb(s, q) {
                                m.le(vec![(1, b), (-1, cur[i][q])], 0);
                            }
                            if q > 0 {
                                // cur[s][q] >= cur[s][q-1] - busy elsewhere at q
                                let mut terms = vec![(1, cur[i][q - 1]), (-1, cur[i][q])];
                                for &o in sites.iter().filter(|&&o| o != s) {
                                    if let Some(b) = sb(o, q) {
                                        terms.push((-1, b));
                                    }
                                }
                                m.le(terms, 0);
                                // change >= busy[s][q] + cur[other][q-1] - 1
                                if let Some(b) = sb(s, q) {
                                    let ch = m.bool();
                                    let mut terms = vec![(1, b), (-1, ch)];
                                    for (j, _) in sites.iter().enumerate().filter(|(j, _)| *j != i) {
                                        terms.push((1, cur[j][q - 1]));
                                    }
                                    m.le(terms, 1);
                                    changes.push((1, ch));
                                }
                            }
                        }
                    }
                    if changes.len() > *max as usize {
                        let s = m.int(0, changes.len() as i64);
                        changes.push((-1, s));
                        m.le(changes, *max as i64);
                        m.minimise(pen, s);
                    }
                }
            }
        }
    }

    Formulation { model: m, x }
}

/// A 0/1 variable equal to the OR of `vs`.
fn or(m: &mut Model, vs: &[Var]) -> Var {
    if vs.len() == 1 {
        return vs[0];
    }
    let b = m.bool();
    let mut sum: Vec<(i64, Var)> = vs.iter().map(|&v| (1, v)).collect();
    sum.push((-1, b));
    m.add(sum, Some(0), None);
    for &v in vs {
        m.le(vec![(1, v), (-1, b)], 0);
    }
    b
}

fn single_or_sum(m: &mut Model, mut terms: Vec<(i64, Var)>) -> Var {
    if terms.len() == 1 {
        return terms[0].1;
    }
    let v = m.bool();
    terms.push((-1, v));
    m.eq(terms, 0);
    v
}

/// xorshift: enough for tie-breakers, no dependency.
pub struct Rng(pub u64);
impl Rng {
    pub fn next(&mut self) -> u64 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        self.0 = x;
        x
    }
}
