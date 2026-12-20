//! Drafts: several timetables for the same problem, each scored and with its warnings.
use std::time::{Duration, Instant};

use serde::Serialize;

use crate::eval::{Assignment, Report, assignment_from, evaluate, timetable_from};
use crate::formulate::{Options, SCALE, formulate};
use crate::grid::Grid;
use crate::lin::Engine;
use crate::model::{Problem, Slot, Timetable, Weight};

/// Mid-year changes: start from this timetable and change as little as possible. Every lesson
/// can move, but each move costs; CP-SAT starts the search from this timetable, so it only looks
/// for the changes that are worth it (a rule that is no longer kept, a new lesson).
pub struct Keep<'a> {
    pub timetable: &'a Timetable,
}

/// What moving a kept lesson costs, in solver units: more than two preferences.
pub const MOVE: i64 = 2 * Weight::Low.penalty() * SCALE;

#[derive(Debug, Clone, Serialize)]
pub struct Draft {
    pub timetable: Timetable,
    pub report: Report,
    pub seed: u64,
    pub engine: String,
    pub millis: u128,
}

/// `count` drafts, each with up to `limit` of solver time. Lessons pinned in `base` stay where
/// they are; each new draft is pushed away from the earlier ones.
pub fn generate(problem: &Problem, engine: &dyn Engine, count: usize, limit: Duration, base: Option<&Timetable>) -> Vec<Draft> {
    generate_with(problem, engine, count, limit, base, None, &mut |_| true)
}

/// As `generate`, calling `progress(drafts done)` before each draft and after the last one: it
/// returns false to stop (the drafts already made are kept).
pub fn generate_with(problem: &Problem, engine: &dyn Engine, count: usize, limit: Duration, base: Option<&Timetable>, keep: Option<&Keep>, progress: &mut dyn FnMut(usize) -> bool) -> Vec<Draft> {
    let grid = Grid::new(problem);
    let (pinned, pin_flags): (Vec<_>, Vec<bool>) = match base {
        Some(t) => {
            let a = assignment_from(&grid, t);
            let flags: Vec<bool> = grid
                .lessons
                .iter()
                .map(|l| t.placements.iter().any(|p| p.pinned && p.index == l.index && p.activity == problem.activities[l.activity].id))
                .collect();
            (a.iter().zip(&flags).map(|(s, &f)| if f { *s } else { None }).collect(), flags)
        }
        None => (vec![None; grid.lessons.len()], vec![false; grid.lessons.len()]),
    };
    let keep: Vec<Option<(Slot, i64)>> = match keep {
        Some(k) => assignment_from(&grid, k.timetable).into_iter().map(|s| s.map(|s| (s, MOVE))).collect(),
        None => Vec::new(),
    };
    // Where the lessons were, with the pins on top.
    let start: Option<Assignment> = (!keep.is_empty()).then(|| keep.iter().zip(&pinned).map(|(k, p)| p.or(k.map(|(s, _)| s))).collect());
    let mut drafts = Vec::new();
    let mut avoid: Vec<Assignment> = Vec::new();
    for i in 0..count {
        if !progress(i) {
            break;
        }
        let seed = i as u64 + 1;
        let started = Instant::now();
        let opt = |strict| Options { pinned: pinned.clone(), avoid: avoid.clone(), seed, strict, keep: keep.clone(), hint: start.clone().unwrap_or_default() };
        // All lessons placed first; if that is impossible (or not found in time), allow holes.
        let strict = formulate(&grid, &opt(true));
        let a: Assignment = match engine.solve(&strict.model, limit, seed) {
            Some(values) => strict.assignment(&grid, &values),
            None => {
                let relaxed = formulate(&grid, &opt(false));
                match engine.solve(&relaxed.model, limit, seed) {
                    Some(values) => relaxed.assignment(&grid, &values),
                    None => start.clone().unwrap_or_else(|| pinned.clone()),
                }
            }
        };
        // Changing as little as possible never ends worse than where it started (a weak solver,
        // too little time): then the draft is the timetable it started from.
        let a = match &start {
            Some(s) if evaluate(&grid, s).score < evaluate(&grid, &a).score => s.clone(),
            _ => a,
        };
        // Stopped during the search: this draft is unfinished, drop it.
        if !progress(i) {
            break;
        }
        let report = evaluate(&grid, &a);
        drafts.push(Draft { timetable: timetable_from(&grid, &a, &pin_flags), report, seed, engine: engine.name().into(), millis: started.elapsed().as_millis() });
        avoid.push(a);
    }
    progress(drafts.len());
    drafts.sort_by_key(|d| d.report.score);
    drafts
}
