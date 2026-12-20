//! Remedies for the warnings of a timetable, checked by the solver (no AI): for the rules behind
//! the blocking and serious warnings, one step lighter at a time (mandatory → important →
//! preference), the timetable is solved again starting from the current one (moving as little as
//! possible), and the warnings before and after are compared. A first try changes no rule: the
//! current timetable may just not be the best one.
use std::time::Duration;

use orario_core::describe;
use orario_core::eval::{Report, Severity};
use orario_core::generate::{Keep, generate_with};
use orario_core::lin::Engine;
use orario_core::model::{Id, Problem, Timetable, Weight};
use orario_core::text::Text;
use serde::Serialize;

/// At most this many rules are tried (each costs a solver run).
pub const MAX_RULES: usize = 6;

/// A rule to try one step lighter.
#[derive(Debug, Clone, PartialEq)]
pub struct Candidate {
    pub constraint: Id,
    pub from: Weight,
    pub to: Weight,
}

fn lighter(w: Weight) -> Option<Weight> {
    match w {
        Weight::Hard => Some(Weight::High),
        Weight::High => Some(Weight::Low),
        Weight::Low => None,
    }
}

/// The rules to try: first those of the blocking and serious warnings, then the other mandatory
/// and important rules of the teachers in those warnings (a clash, a lesson that does not fit…).
pub fn candidates(p: &Problem, report: &Report) -> Vec<Candidate> {
    let bad: Vec<_> = report.violations.iter().filter(|v| v.severity >= Severity::Serious).collect();
    let mut ids: Vec<Id> = Vec::new();
    for v in &bad {
        if let Some(c) = &v.constraint
            && !ids.contains(c)
        {
            ids.push(c.clone());
        }
    }
    let mut others: Vec<&orario_core::model::Constraint> = p
        .constraints
        .iter()
        .filter(|c| c.weight != Weight::Low && !ids.contains(&c.id))
        .filter(|c| bad.iter().any(|v| v.teachers.contains(c.rule.teacher())))
        .collect();
    others.sort_by_key(|c| std::cmp::Reverse(c.weight));
    ids.extend(others.into_iter().map(|c| c.id.clone()));
    ids.into_iter()
        .filter_map(|id| {
            let c = p.constraints.iter().find(|c| c.id == id)?;
            Some(Candidate { constraint: id, from: c.weight, to: lighter(c.weight)? })
        })
        .take(MAX_RULES)
        .collect()
}

/// What a try gives.
#[derive(Debug, Clone, Serialize)]
pub struct Remedy {
    /// The rule made lighter (none: the same rules, solved again).
    pub constraint: Option<Id>,
    pub rule: Option<Text>,
    pub from: Option<Weight>,
    pub to: Option<Weight>,
    pub before: Counts,
    pub after: Counts,
    /// Lessons in another place than in the starting timetable.
    pub moved: usize,
    /// Warnings that go away, and new ones (the lighter rule's own included).
    pub solved: Vec<Text>,
    pub added: Vec<Text>,
    #[serde(skip)]
    pub timetable: Timetable,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq, PartialOrd, Ord)]
pub struct Counts {
    pub blocking: usize,
    pub serious: usize,
    pub minor: usize,
    pub score: i64,
}

pub fn counts(r: &Report) -> Counts {
    Counts { blocking: r.count(Severity::Blocking), serious: r.count(Severity::Serious), minor: r.count(Severity::Minor), score: r.score }
}

impl Remedy {
    /// Better than the start: fewer blocking, then fewer serious, then a lower score.
    pub fn helps(&self) -> bool {
        (self.after.blocking, self.after.serious, self.after.score) < (self.before.blocking, self.before.serious, self.before.score)
    }
}

/// The problem with the candidate's rule one step lighter.
pub fn relaxed(p: &Problem, c: &Candidate) -> Problem {
    let mut q = p.clone();
    for x in q.constraints.iter_mut().filter(|x| x.id == c.constraint) {
        x.weight = c.to;
    }
    q
}

/// One try: `candidate` (or none) on `base`, `seconds` of solver time. None if the solver gave
/// nothing (stopped).
pub fn try_one(p: &Problem, base: &Timetable, before: &Report, candidate: Option<&Candidate>, engine: &dyn Engine, seconds: u64, go_on: &mut dyn FnMut() -> bool) -> Option<Remedy> {
    let q = candidate.map_or_else(|| p.clone(), |c| relaxed(p, c));
    let pins = Some(base).filter(|t| t.placements.iter().any(|p| p.pinned));
    let keep = Keep { timetable: base };
    let draft = generate_with(&q, engine, 1, Duration::from_secs(seconds), pins, Some(&keep), &mut |_| go_on()).into_iter().next()?;
    let after = &draft.report;
    let key = |t: &Text| t.it.clone();
    let solved: Vec<Text> = before.violations.iter().filter(|v| v.severity >= Severity::Serious && !after.violations.iter().any(|w| key(&w.text) == key(&v.text))).map(|v| v.text.clone()).collect();
    let added: Vec<Text> = after.violations.iter().filter(|v| v.severity >= Severity::Serious && !before.violations.iter().any(|w| key(&w.text) == key(&v.text))).map(|v| v.text.clone()).collect();
    let slot = |t: &Timetable, a: &str, i: u8| t.placements.iter().find(|x| x.activity == a && x.index == i).and_then(|x| x.slot);
    let moved = draft.timetable.placements.iter().filter(|x| slot(base, &x.activity, x.index) != x.slot).count();
    let c = candidate.and_then(|c| p.constraints.iter().find(|x| x.id == c.constraint));
    Some(Remedy {
        constraint: candidate.map(|c| c.constraint.clone()),
        rule: c.map(|c| describe::rule(p, c)),
        from: candidate.map(|c| c.from),
        to: candidate.map(|c| c.to),
        before: counts(before),
        after: counts(after),
        moved,
        solved,
        added,
        timetable: draft.timetable,
    })
}
