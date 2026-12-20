//! A made-up istituto comprensivo for tests and demos: no real people.
//!
//! - Infanzia «Girasole» (Borgo): 3 sections, 8:00–16:00, two teachers each by shifts.
//! - Primaria «Collodi» (Borgo): 5 classes, 27 periods (Tuesday afternoon too).
//! - Secondaria «Fermi» (Valle, 20 minutes away): 6 classes, 30 periods.
//!
//! The religion teacher works at Collodi and Fermi, the music teacher too.
use crate::model::*;

fn hours(from: u16, n: usize) -> Vec<Period> {
    (0..n).map(|i| Period { start: from + 60 * i as u16, end: from + 60 * (i as u16 + 1) }).collect()
}

struct B {
    p: Problem,
    n: usize,
}

impl B {
    fn teacher(&mut self, id: &str, name: &str) {
        self.p.teachers.push(Teacher { id: id.into(), name: name.into(), ..Default::default() });
    }
    fn act(&mut self, subject: &str, teacher: &str, class: &str, lessons: &[u8], kind: ActivityKind, resource: Option<&str>) {
        self.n += 1;
        self.p.activities.push(Activity {
            id: format!("a{}", self.n),
            subject: subject.into(),
            teachers: vec![teacher.into()],
            classes: vec![class.into()],
            lessons: lessons.to_vec(),
            kind,
            resource: resource.map(Into::into),
            spread: true,
        });
    }
    fn main(&mut self, subject: &str, teacher: &str, class: &str, lessons: &[u8]) {
        self.act(subject, teacher, class, lessons, ActivityKind::Main, None);
    }
    fn rule(&mut self, weight: Weight, rule: Rule) {
        let id = format!("r{}", self.p.constraints.len() + 1);
        self.p.constraints.push(Constraint { id, weight, rule, note: String::new() });
    }
}

/// Name of the sample school year.
pub const YEAR: &str = "2026/27";

pub fn comprensivo() -> Problem {
    let mut b = B { p: Problem { default_travel_minutes: 20, ..Default::default() }, n: 0 };
    let week = |day: Vec<Period>| -> Vec<Vec<Period>> { (0..5).map(|_| day.clone()).collect() };
    let mut primaria = week(hours(8 * 60 + 15, 5));
    primaria[1].extend(hours(14 * 60 + 15, 2));
    b.p.sites = vec![
        Site { id: "inf".into(), name: "Infanzia Girasole".into(), town: "Borgo".into(), level: Level::Infanzia, days: week(hours(8 * 60, 8)) },
        Site { id: "pri".into(), name: "Primaria Collodi".into(), town: "Borgo".into(), level: Level::Primaria, days: primaria },
        Site { id: "sec".into(), name: "Secondaria Fermi".into(), town: "Valle".into(), level: Level::Secondaria, days: week(hours(8 * 60, 6)) },
    ];
    b.p.travel = vec![Travel { from: "inf".into(), to: "pri".into(), minutes: 5 }, Travel { from: "pri".into(), to: "sec".into(), minutes: 20 }];
    b.p.resources = vec![Resource { id: "pal-pri".into(), name: "Palestra Collodi".into() }, Resource { id: "pal-sec".into(), name: "Palestra Fermi".into() }];

    // Infanzia: two teachers per section, 20 periods of shift + 5 of compresenza each.
    for (i, sec) in ["A", "B", "C"].iter().enumerate() {
        let class = format!("inf-{sec}");
        b.p.classes.push(Class { id: class.clone(), name: format!("Sez. {sec}"), site: "inf".into(), open: vec![] });
        for k in 0..2 {
            let t = format!("i{}", i * 2 + k + 1);
            b.teacher(&t, &format!("Maestra Infanzia {}", i * 2 + k + 1));
            b.main("Turno", &t, &class, &[4; 5]);
            b.act("Compresenza", &t, &class, &[1; 5], ActivityKind::Support, None);
        }
    }

    // Primaria.
    for n in 1..=5 {
        b.p.classes.push(Class { id: format!("p{n}"), name: format!("{n}A"), site: "pri".into(), open: vec![] });
    }
    for (id, name) in [("p-ita12", "Maestra Rossi"), ("p-mat12", "Maestra Bianchi"), ("p-ita34", "Maestra Verdi"), ("p-mat34", "Maestro Neri"), ("p-tut5", "Maestra Gialli"), ("p-ing", "Maestra Inglese")] {
        b.teacher(id, name);
    }
    b.teacher("rel", "Prof. Religione");
    b.teacher("mus", "Prof. Musica");
    for n in 1..=5 {
        let c = format!("p{n}");
        let (ita, mat) = match n {
            1 | 2 => ("p-ita12", "p-mat12"),
            3 | 4 => ("p-ita34", "p-mat34"),
            _ => ("p-tut5", "p-tut5"),
        };
        b.main("Italiano", ita, &c, &[2, 2, 1, 1, 1]);
        b.main("Storia", ita, &c, &[1, 1]);
        b.main("Arte", ita, &c, &[1]);
        b.main("Matematica", mat, &c, &[2, 1, 1, 1, 1]);
        b.main("Scienze", mat, &c, &[1, 1]);
        b.main("Geografia", mat, &c, &[1, 1]);
        b.act("Ed. fisica", mat, &c, &[1], ActivityKind::Main, Some("pal-pri"));
        b.main("Inglese", "p-ing", &c, &[1, 1, 1]);
        b.main("Religione", "rel", &c, &[1, 1]);
        b.main("Musica", "mus", &c, &[1]);
    }

    // Secondaria.
    let classes = ["1A", "2A", "3A", "1B", "2B", "3B"];
    for c in classes {
        b.p.classes.push(Class { id: format!("s{c}"), name: c.into(), site: "sec".into(), open: vec![] });
    }
    for (id, name) in [
        ("s-let1", "Prof. Lettere 1"),
        ("s-let2", "Prof. Lettere 2"),
        ("s-let3", "Prof. Lettere 3"),
        ("s-matA", "Prof. Matematica A"),
        ("s-matB", "Prof. Matematica B"),
        ("s-ing", "Prof. Inglese"),
        ("s-fra", "Prof. Francese"),
        ("s-tec", "Prof. Tecnologia"),
        ("s-art", "Prof. Arte"),
        ("s-ef", "Prof. Ed. fisica"),
        ("s-sos", "Prof. Sostegno"),
    ] {
        b.teacher(id, name);
    }
    for (i, c) in classes.iter().enumerate() {
        let c = format!("s{c}");
        let let_t = ["s-let1", "s-let1", "s-let2", "s-let2", "s-let3", "s-let3"][i];
        let mat_t = if i < 3 { "s-matA" } else { "s-matB" };
        b.main("Italiano", let_t, &c, &[2, 1, 1, 1, 1]);
        b.main("Storia", let_t, &c, &[1, 1]);
        b.main("Geografia", let_t, &c, &[1, 1]);
        b.main("Matematica", mat_t, &c, &[2, 1, 1, 1, 1]);
        b.main("Inglese", "s-ing", &c, &[1, 1, 1]);
        b.main("Francese", "s-fra", &c, &[1, 1]);
        b.main("Tecnologia", "s-tec", &c, &[2]);
        b.main("Arte", "s-art", &c, &[2]);
        b.main("Musica", "mus", &c, &[1, 1]);
        b.act("Ed. fisica", "s-ef", &c, &[2], ActivityKind::Main, Some("pal-sec"));
        b.main("Religione", "rel", &c, &[1]);
    }
    b.act("Sostegno", "s-sos", "s2A", &[2, 2, 2, 2, 1], ActivityKind::Support, None);

    // Wishes and limits.
    b.rule(Weight::Hard, Rule::FreeDays { teacher: "rel".into(), count: 1, days: vec![] });
    b.rule(Weight::Hard, Rule::MaxSiteChanges { teacher: "rel".into(), max: 1 });
    b.rule(Weight::Hard, Rule::MaxSiteChanges { teacher: "mus".into(), max: 1 });
    // Completes the chair in another school on Thursday and Friday.
    b.rule(Weight::Hard, Rule::Unavailable { teacher: "s-fra".into(), day: 3, from: None, to: None });
    b.rule(Weight::Hard, Rule::Unavailable { teacher: "s-fra".into(), day: 4, from: None, to: None });
    b.rule(Weight::High, Rule::Unavailable { teacher: "p-mat12".into(), day: 0, from: Some(8 * 60), to: Some(10 * 60 + 15) });
    for t in ["s-let1", "s-let2", "s-let3", "s-matA", "s-matB", "s-ing", "s-tec", "s-art", "s-ef"] {
        b.rule(Weight::High, Rule::FreeDays { teacher: t.into(), count: 1, days: vec![] });
        b.rule(Weight::High, Rule::MaxWeeklyGaps { teacher: t.into(), max: 2 });
    }
    b.rule(Weight::Low, Rule::MaxDailyPeriods { teacher: "s-matA".into(), max: 4 });
    b.rule(Weight::Low, Rule::MaxConsecutive { teacher: "s-ef".into(), max: 4 });
    b.rule(Weight::Low, Rule::MinDailyPeriods { teacher: "p-ing".into(), min: 3 });
    b.p
}

/// The same school with a wish that cannot be met: English in the secondaria (18 periods) only
/// on Thursday and Friday (12 periods).
pub fn comprensivo_impossibile() -> Problem {
    let mut p = comprensivo();
    for day in 0..3 {
        p.constraints.push(Constraint { id: format!("x{day}"), weight: Weight::Hard, rule: Rule::Unavailable { teacher: "s-ing".into(), day, from: None, to: None }, note: String::new() });
    }
    p
}
