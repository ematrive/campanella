use std::time::Duration;

use orario_core::engines::pumpkin::Pumpkin;
use orario_core::eval::{Assignment, Severity, evaluate};
use orario_core::generate::generate;
use orario_core::grid::Grid;
use orario_core::model::*;

fn period(h: u16) -> Period {
    Period { start: h * 60, end: h * 60 + 60 }
}

/// Two sites 20 minutes apart, Monday–Tuesday, three periods 8–11.
fn tiny() -> Problem {
    let day = vec![period(8), period(9), period(10)];
    let site = |id: &str| Site { id: id.into(), name: id.to_uppercase(), town: String::new(), level: Level::Secondaria, days: vec![day.clone(), day.clone()] };
    let act = |id: &str, t: &str, c: &str, n: usize| Activity { id: id.into(), subject: id.to_uppercase(), teachers: vec![t.into()], classes: vec![c.into()], lessons: vec![1; n], kind: ActivityKind::Main, resource: None, spread: false };
    Problem {
        sites: vec![site("a"), site("b")],
        travel: vec![Travel { from: "a".into(), to: "b".into(), minutes: 20 }],
        default_travel_minutes: 20,
        teachers: vec![Teacher { id: "t1".into(), name: "T1".into(), ..Default::default() }, Teacher { id: "t2".into(), name: "T2".into(), ..Default::default() }],
        classes: vec![Class { id: "c1".into(), name: "1A".into(), site: "a".into(), open: vec![] }, Class { id: "c2".into(), name: "1B".into(), site: "b".into(), open: vec![] }],
        resources: vec![],
        activities: vec![act("x", "t1", "c1", 3), act("y", "t2", "c1", 3), act("z", "t1", "c2", 3), act("w", "t2", "c2", 3)],
        constraints: vec![],
    }
}

fn slot(day: u8, period: u8) -> Option<Slot> {
    Some(Slot { day, period })
}

/// t1: c1 (site a) on Monday, c2 (site b) on Tuesday; t2 the other way round.
fn good() -> Assignment {
    vec![slot(0, 0), slot(0, 1), slot(0, 2), slot(1, 0), slot(1, 1), slot(1, 2), slot(1, 0), slot(1, 1), slot(1, 2), slot(0, 0), slot(0, 1), slot(0, 2)]
}

fn kinds(p: &Problem, a: &Assignment) -> Vec<String> {
    let g = Grid::new(p);
    evaluate(&g, a).violations.into_iter().map(|v| v.kind).collect()
}

#[test]
fn a_valid_timetable_has_no_warnings() {
    let p = tiny();
    let g = Grid::new(&p);
    assert!(g.issues.is_empty(), "{:?}", g.issues);
    let r = evaluate(&g, &good());
    assert_eq!(r.score, 0, "{:?}", r.violations);
}

#[test]
fn clashes_and_holes_are_blocking() {
    let p = tiny();
    let mut a = good();
    a[3] = slot(0, 0); // y over x in c1, Monday 1
    let k = kinds(&p, &a);
    assert!(k.contains(&"class_clash".to_string()));
    assert!(k.contains(&"uncovered".to_string()));
    a = good();
    a[11] = None;
    assert!(kinds(&p, &a).contains(&"uncovered".to_string()));
    assert!(kinds(&p, &a).contains(&"unplaced".to_string()));
}

#[test]
fn travel_time_between_sites() {
    let p = tiny();
    let mut a = good();
    // Swap x0 (site a) and z0 (site b): t1 changes site between back-to-back periods.
    a[0] = slot(1, 0);
    a[6] = slot(0, 0);
    let g = Grid::new(&p);
    let r = evaluate(&g, &a);
    assert!(r.violations.iter().any(|v| v.kind == "travel"), "{:?}", r.violations);
    assert!(g.periods_clash(0, period(9), 1, period(10)));
    assert!(!g.periods_clash(0, period(8), 1, period(10)));
}

#[test]
fn teacher_rules() {
    let mut p = tiny();
    let rule = |r: Rule| Constraint { id: "r".into(), weight: Weight::Low, rule: r, note: String::new() };
    p.constraints = vec![
        rule(Rule::FreeDays { teacher: "t1".into(), count: 1, days: vec![] }),
        rule(Rule::MaxDailyPeriods { teacher: "t2".into(), max: 2 }),
        rule(Rule::Unavailable { teacher: "t1".into(), day: 0, from: Some(9 * 60), to: Some(10 * 60) }),
    ];
    let k = kinds(&p, &good());
    // t1 works both days; t2 has 3 periods on both days; t1 teaches at 9 on Monday.
    assert_eq!(k.iter().filter(|k| *k == "free_days").count(), 1);
    assert_eq!(k.iter().filter(|k| *k == "max_daily").count(), 2);
    assert_eq!(k.iter().filter(|k| *k == "unavailable").count(), 1);
}

#[test]
fn gaps_runs_and_site_changes() {
    use orario_core::eval::{TeacherDay, consecutive_excess};
    let d = TeacherDay { busy: vec![true, false, true, true, false], lessons: vec![(0, 1, 0, 0), (2, 3, 1, 1), (3, 4, 0, 2)] };
    assert_eq!(d.gaps(), 1);
    assert_eq!(d.longest_run(), 2);
    assert_eq!(d.site_changes(), 2);
    assert_eq!(consecutive_excess(&[true, true, true, true], 2), 2);
}

#[test]
fn solver_finds_a_clean_timetable() {
    let mut p = tiny();
    p.constraints = vec![Constraint { id: "r".into(), weight: Weight::High, rule: Rule::FreeDays { teacher: "t1".into(), count: 1, days: vec![] }, note: String::new() }];
    let d = &generate(&p, &Pumpkin::default(), 1, Duration::from_secs(10), None)[0];
    // t1 has 6 periods in 6 slots: a free day is impossible, the rest must hold.
    assert_eq!(d.report.count(Severity::Blocking), 0, "{:?}", d.report.violations);
    assert!(d.report.violations.iter().all(|v| v.kind == "free_days"));
}

#[test]
fn pinned_lessons_stay() {
    let p = tiny();
    let g = Grid::new(&p);
    let mut base = orario_core::eval::timetable_from(&g, &good(), &[]);
    base.placements[0].pinned = true;
    base.placements[0].slot = slot(1, 2);
    // x0 on Tuesday 10 moves all of c1's and t1's week around it: it must stay there.
    let d = &generate(&p, &Pumpkin::default(), 1, Duration::from_secs(10), Some(&base))[0];
    let x0 = d.timetable.placements.iter().find(|pl| pl.activity == "x" && pl.index == 0).unwrap();
    assert_eq!(x0.slot, slot(1, 2));
    assert!(x0.pinned);
}

#[test]
fn sample_school_is_consistent() {
    let p = orario_core::sample::comprensivo();
    let g = Grid::new(&p);
    assert!(g.issues.is_empty(), "{:?}", g.issues.iter().map(|i| &i.text.it).collect::<Vec<_>>());
}

/// Needs OR-Tools' `sat_runner`: `SAT_RUNNER=/path/to/sat_runner cargo test -- --ignored`.
#[test]
#[ignore]
fn cpsat_solves_the_sample_school() {
    // As many workers as the machine has (CI runners have 3 or 4).
    let workers = std::thread::available_parallelism().map_or(4, |n| n.get() as u32);
    let e = cpsat(workers);
    let p = orario_core::sample::comprensivo();
    let d = &generate(&p, &e, 1, Duration::from_secs(60), None)[0];
    assert_eq!(d.report.count(Severity::Blocking), 0, "{:?}", d.report.violations.iter().map(|v| &v.text.it).collect::<Vec<_>>());
}

fn cpsat(workers: u32) -> orario_core::engines::cpsat::CpSat {
    let runner = std::env::var("SAT_RUNNER").expect("SAT_RUNNER");
    orario_core::engines::cpsat::CpSat::new(runner.into(), workers, std::env::temp_dir().join(format!("orario-test-{workers}")))
}

/// Cancelling stops the program at once and keeps no unfinished draft.
#[test]
#[ignore]
fn cpsat_stops_when_cancelled() {
    use std::sync::atomic::Ordering;
    let e = cpsat(2);
    let cancel = e.cancel.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(2));
        cancel.store(true, Ordering::Relaxed);
    });
    let started = std::time::Instant::now();
    let p = orario_core::sample::comprensivo();
    let cancelled = e.cancel.clone();
    let drafts = orario_core::generate::generate_with(&p, &e, 3, Duration::from_secs(60), None, None, &mut |_| !cancelled.load(Ordering::Relaxed));
    assert!(drafts.is_empty());
    assert!(started.elapsed() < Duration::from_secs(10), "{:?}", started.elapsed());
}

/// The solver's objective and the evaluator's score count the same things: at the optimum of a
/// small problem with every rule type, objective = SCALE × score.
#[test]
fn solver_objective_matches_evaluator() {
    use orario_core::engines::pumpkin::Pumpkin;
    use orario_core::formulate::{Options, SCALE, formulate};
    use orario_core::lin::Engine;
    let mut p = tiny();
    for a in &mut p.activities {
        a.spread = a.id == "x";
    }
    let rule = |id: &str, w: Weight, r: Rule| Constraint { id: id.into(), weight: w, rule: r, note: String::new() };
    p.constraints = vec![
        rule("a", Weight::High, Rule::FreeDays { teacher: "t2".into(), count: 1, days: vec![] }),
        rule("b", Weight::Low, Rule::MaxDailyPeriods { teacher: "t1".into(), max: 2 }),
        rule("c", Weight::Low, Rule::MinDailyPeriods { teacher: "t2".into(), min: 4 }),
        rule("d", Weight::Low, Rule::MaxWeeklyGaps { teacher: "t1".into(), max: 0 }),
        rule("e", Weight::Low, Rule::MaxConsecutive { teacher: "t2".into(), max: 2 }),
        rule("f", Weight::High, Rule::MaxSiteChanges { teacher: "t1".into(), max: 0 }),
        rule("g", Weight::Low, Rule::Unavailable { teacher: "t2".into(), day: 0, from: Some(8 * 60), to: Some(9 * 60) }),
    ];
    let g = Grid::new(&p);
    let f = formulate(&g, &Options::default());
    let values = Pumpkin::default().solve(&f.model, Duration::from_secs(20), 0).expect("solution");
    let a = f.assignment(&g, &values);
    let r = evaluate(&g, &a);
    assert!(r.score > 0, "the rules above cannot all hold");
    assert_eq!(f.model.value(&values), SCALE * r.score, "{:?}", r.violations.iter().map(|v| &v.text.it).collect::<Vec<_>>());
}

/// Morning in one site, afternoon in another with a different bell: the teacher's day is read on
/// the main site's grid by time, not by period number.
#[test]
fn sites_with_different_bells() {
    let morning = vec![period(8), period(9), period(10), period(11)];
    let afternoon = vec![period(13), period(14)];
    let site = |id: &str, day: Vec<Period>| Site { id: id.into(), name: id.into(), town: String::new(), level: Level::Primaria, days: vec![day] };
    let act = |id: &str, c: &str, n: usize| Activity { id: id.into(), subject: id.into(), teachers: vec!["t".into()], classes: vec![c.into()], lessons: vec![1; n], kind: ActivityKind::Main, resource: None, spread: false };
    let p = Problem {
        sites: vec![site("a", morning), site("b", afternoon)],
        travel: vec![],
        default_travel_minutes: 30,
        teachers: vec![Teacher { id: "t".into(), name: "T".into(), ..Default::default() }],
        classes: vec![Class { id: "ca".into(), name: "A".into(), site: "a".into(), open: vec![] }, Class { id: "cb".into(), name: "B".into(), site: "b".into(), open: vec![] }],
        resources: vec![],
        activities: vec![act("x", "ca", 4), act("y", "cb", 2)],
        constraints: vec![Constraint { id: "r".into(), weight: Weight::Hard, rule: Rule::MaxWeeklyGaps { teacher: "t".into(), max: 0 }, note: String::new() }],
    };
    let g = Grid::new(&p);
    // b's periods map after a's last one, not onto a's first two.
    assert_eq!(g.axis[0][&(1, 0, 0)], 3);
    let d = &generate(&p, &Pumpkin::default(), 1, Duration::from_secs(10), None)[0];
    assert_eq!(d.report.score, 0, "{:?}", d.report.violations.iter().map(|v| &v.text.it).collect::<Vec<_>>());
}

/// The demo school: no data error, only the warning on the potenziamento teacher's hours.
#[test]
fn demo_school_is_consistent() {
    let p = orario_core::demo::secondaria();
    let g = Grid::new(&p);
    let issues: Vec<_> = g.issues.iter().map(|i| (i.blocking, i.text.it.as_str())).collect();
    assert_eq!(issues, vec![(false, "Davide Greco: 8 ore assegnate su 18 di servizio")]);
    assert_eq!(p.teachers.len(), 27);
    assert_eq!(p.classes.len(), 12);
}

/// The demo with CP-SAT: nothing blocking, and the wish that cannot be met shows up.
#[test]
#[ignore]
fn cpsat_solves_the_demo_school() {
    let workers = std::thread::available_parallelism().map_or(4, |n| n.get() as u32);
    let p = orario_core::demo::secondaria();
    let d = &generate(&p, &cpsat(workers), 1, Duration::from_secs(60), None)[0];
    let texts: Vec<_> = d.report.violations.iter().map(|v| (v.severity, v.text.it.clone())).collect();
    assert_eq!(d.report.count(Severity::Blocking), 0, "{texts:?}");
    assert!(texts.iter().any(|(_, t)| t.starts_with("Sara Lombardi")), "{texts:?}");
}
