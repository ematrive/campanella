//! A made-up secondaria di primo grado on two sites, for demonstrations to the teachers who will
//! use the app: invented names and towns, no real people. It has the cases that come up in real
//! schools:
//!
//! - two sites with different weeks and bells: «Castello» Monday–Friday 8:00–14:00, «Torre»
//!   Monday–Saturday 8:10–13:10, 15 minutes apart; the same class names (1A, 2A, 3A) in both;
//! - one class at «Torre» on tempo prolungato (Monday and Wednesday afternoon, after lunch);
//! - teachers on both sites (religion, English, technology, music, sostegno, approfondimento);
//! - teachers who complete their hours in another school (whole days unavailable);
//! - part-time teachers (spezzoni), a potenziamento teacher with hours "a disposizione";
//! - a shared gym and a computer lab (one class at a time), double periods;
//! - sostegno alongside the class's lessons;
//! - a wish that cannot be met (at most 3 periods a day with 18 periods a week): the drafts
//!   show it as a warning.
use crate::model::*;

/// Name of the demo institute and its school year.
pub const NAME: &str = "Istituto comprensivo di Valfiorita (demo)";
pub const YEAR: &str = "2026/27";

fn periods(from: u16, n: usize) -> Vec<Period> {
    (0..n).map(|i| Period { start: from + 60 * i as u16, end: from + 60 * (i as u16 + 1) }).collect()
}

struct B {
    p: Problem,
}

impl B {
    fn teacher(&mut self, id: &str, name: &str, hours: u8, note: &str) {
        self.p.teachers.push(Teacher { id: id.into(), name: name.into(), hours: Some(hours), note: note.into() });
    }
    fn act(&mut self, subject: &str, teachers: &[&str], class: &str, lessons: &[u8], kind: ActivityKind, resource: Option<&str>) {
        self.act_spread(subject, teachers, class, lessons, kind, resource, true);
    }
    #[allow(clippy::too_many_arguments)]
    fn act_spread(&mut self, subject: &str, teachers: &[&str], class: &str, lessons: &[u8], kind: ActivityKind, resource: Option<&str>, spread: bool) {
        let id = format!("{}-{}", class, subject.to_lowercase().replace(' ', "-").replace('.', ""));
        self.p.activities.push(Activity {
            id,
            subject: subject.into(),
            teachers: teachers.iter().map(|t| t.to_string()).collect(),
            classes: vec![class.into()],
            lessons: lessons.to_vec(),
            kind,
            resource: resource.map(Into::into),
            spread,
        });
    }
    fn main(&mut self, subject: &str, teacher: &str, class: &str, lessons: &[u8]) {
        self.act(subject, &[teacher], class, lessons, ActivityKind::Main, None);
    }
    fn rule(&mut self, weight: Weight, rule: Rule, note: &str) {
        let id = format!("r{}", self.p.constraints.len() + 1);
        self.p.constraints.push(Constraint { id, weight, rule, note: note.into() });
    }
}

pub fn secondaria() -> Problem {
    let mut b = B { p: Problem { default_travel_minutes: 20, ..Default::default() } };

    // «Castello»: Monday–Friday, six periods. «Torre»: Monday–Saturday, five periods, and two
    // more on Monday and Wednesday afternoon after lunch (13:10–14:10).
    let castello: Vec<Vec<Period>> = (0..5).map(|_| periods(8 * 60, 6)).collect();
    let mut torre: Vec<Vec<Period>> = (0..6).map(|_| periods(8 * 60 + 10, 5)).collect();
    for d in [0, 2] {
        torre[d].extend(periods(14 * 60 + 10, 2));
    }
    b.p.sites = vec![
        Site { id: "castello".into(), name: "Plesso Castello".into(), town: "Valfiorita".into(), level: Level::Secondaria, days: castello },
        Site { id: "torre".into(), name: "Plesso Torre".into(), town: "Poggiolungo".into(), level: Level::Secondaria, days: torre },
    ];
    b.p.travel = vec![Travel { from: "castello".into(), to: "torre".into(), minutes: 15 }];
    b.p.resources = vec![
        Resource { id: "palestra-castello".into(), name: "Palestra Castello".into() },
        Resource { id: "lab-castello".into(), name: "Laboratorio di informatica Castello".into() },
        Resource { id: "palestra-torre".into(), name: "Palestra Torre".into() },
    ];

    // Classes: the same names on both sites. At «Torre» only 1A has the afternoons.
    let a = ["1A", "2A", "3A", "1B", "2B", "3B", "1C", "2C", "3C"];
    for c in a {
        b.p.classes.push(Class { id: format!("c-{c}"), name: c.into(), site: "castello".into(), open: vec![] });
    }
    let mornings: Vec<(u8, u8)> = (0..6u8).flat_map(|d| (0..5u8).map(move |p| (d, p))).collect();
    for c in ["1A", "2A", "3A"] {
        let open = if c == "1A" { vec![] } else { mornings.clone() };
        b.p.classes.push(Class { id: format!("t-{c}"), name: c.into(), site: "torre".into(), open });
    }

    // Teachers. Hours of service as on the appointment; the note says what the app cannot know.
    for (id, name, hours, note) in [
        ("bellandi", "Anna Bellandi", 18, ""),
        ("ferretti", "Marco Ferretti", 18, ""),
        ("marchetti", "Giulia Marchetti", 18, ""),
        ("dangelo", "Chiara D'Angelo", 18, ""),
        ("sarti", "Niccolò Sarti", 18, "Lettere a Castello (3C) e a Torre (1A)."),
        ("rinaldi", "Elena Rinaldi", 18, ""),
        ("fontana", "Laura Fontana", 14, "Spezzone: approfondimento di italiano in tutte le classi e laboratorio di lettura."),
        ("conti", "Paolo Conti", 18, ""),
        ("moretti", "Silvia Moretti", 18, ""),
        ("galli", "Francesca Galli", 18, ""),
        ("esposito", "Roberto Esposito", 18, ""),
        ("greco", "Davide Greco", 18, "Potenziamento: le ore non assegnate sono a disposizione per le supplenze."),
        ("lombardi", "Sara Lombardi", 18, ""),
        ("mancini", "Andrea Mancini", 18, "Inglese a Castello e a Torre."),
        ("costa", "Martina Costa", 18, ""),
        ("fernandez", "Lucía Fernández", 6, "Completa la cattedra all'IC di Borgonuovo il lunedì, martedì e mercoledì."),
        ("ricci", "Giorgio Ricci", 18, ""),
        ("bruno", "Valentina Bruno", 6, "Spezzone di tecnologia."),
        ("leone", "Federica Leone", 18, ""),
        ("villa", "Simone Villa", 6, "Completa all'IC di Borgonuovo; il sabato non c'è."),
        ("marini", "Tommaso Marini", 18, "Non ha la macchina: un solo plesso al giorno."),
        ("caruso", "Irene Caruso", 6, "Spezzone di musica."),
        ("ferrara", "Luca Ferrara", 18, ""),
        ("testa", "Beatrice Testa", 6, "Spezzone di educazione fisica."),
        ("gentile", "Paola Gentile", 12, "Religione cattolica in tutte le classi."),
        ("deluca", "Giovanni De Luca", 18, "Sostegno in 2B (Castello) e 1A (Torre)."),
        ("pellegrini", "Roberta Pellegrini", 18, "Sostegno in 1C e 3A (Castello)."),
    ] {
        b.teacher(id, name, hours, note);
    }

    // Who teaches what, class by class.
    let lettere = |c: &str| match c {
        "c-1A" | "c-2A" => "bellandi",
        "c-3A" | "c-1B" => "ferretti",
        "c-2B" | "c-3B" => "marchetti",
        "c-1C" | "c-2C" => "dangelo",
        "c-3C" | "t-1A" => "sarti",
        _ => "rinaldi",
    };
    let matematica = |c: &str| match c {
        "c-1A" | "c-2A" | "c-3A" => "conti",
        "c-1B" | "c-2B" | "c-3B" => "moretti",
        "c-1C" | "c-2C" | "c-3C" => "galli",
        _ => "esposito",
    };
    let all: Vec<String> = b.p.classes.iter().map(|c| c.id.clone()).collect();
    for c in &all {
        let c = c.as_str();
        let torre = c.starts_with("t-");
        let row_c = c.starts_with("c-") && c.ends_with('C');
        let (pal, lab) = if torre { ("palestra-torre", None) } else { ("palestra-castello", Some("lab-castello")) };
        b.main("Italiano", lettere(c), c, &[2, 1, 1, 1]);
        b.main("Storia", lettere(c), c, &[1, 1]);
        b.main("Geografia", lettere(c), c, &[1, 1]);
        b.main("Approfondimento", "fontana", c, &[1]);
        b.main("Matematica", matematica(c), c, &[2, 1, 1]);
        b.main("Scienze", matematica(c), c, &[1, 1]);
        b.main("Inglese", if torre || row_c { "mancini" } else { "lombardi" }, c, &[1, 1, 1]);
        if torre {
            b.main("Spagnolo", "fernandez", c, &[1, 1]);
        } else {
            b.main("Francese", "costa", c, &[1, 1]);
        }
        b.act("Tecnologia", &[if row_c { "bruno" } else { "ricci" }], c, &[2], ActivityKind::Main, lab);
        b.main("Arte", if torre { "villa" } else { "leone" }, c, &[2]);
        b.main("Musica", if row_c { "caruso" } else { "marini" }, c, &[1, 1]);
        b.act("Ed. fisica", &[if torre { "testa" } else { "ferrara" }], c, &[2], ActivityKind::Main, Some(pal));
        b.main("Religione", "gentile", c, &[1]);
    }
    // Tempo prolungato in 1A at «Torre»: two more double periods.
    b.main("Laboratorio di lettura", "fontana", "t-1A", &[2]);
    b.main("Laboratorio scientifico", "greco", "t-1A", &[2]);
    // Alongside the class's lessons; sostegno may have two blocks on the same day.
    b.act_spread("Sostegno", &["deluca"], "c-2B", &[2, 2, 2, 2, 1], ActivityKind::Support, None, false);
    b.act_spread("Sostegno", &["deluca"], "t-1A", &[2, 2, 2, 2, 1], ActivityKind::Support, None, false);
    b.act_spread("Sostegno", &["pellegrini"], "c-1C", &[2, 2, 2, 2, 1], ActivityKind::Support, None, false);
    b.act_spread("Sostegno", &["pellegrini"], "c-3A", &[2, 2, 2, 2, 1], ActivityKind::Support, None, false);
    for c in ["c-3A", "c-3B", "c-3C"] {
        b.act("Potenziamento matematica", &["greco"], c, &[1, 1], ActivityKind::Support, None);
    }

    // Wishes and limits, with the sentence they come from.
    use Rule::*;
    use Weight::*;
    let t = |s: &str| s.to_string();
    b.rule(Hard, FreeDays { teacher: t("gentile"), count: 1, days: vec![] }, "Chiede un giorno libero.");
    b.rule(Hard, MaxSiteChanges { teacher: t("gentile"), max: 1 }, "Al massimo un cambio di plesso al giorno.");
    for day in 0..3 {
        b.rule(Hard, Unavailable { teacher: t("fernandez"), day, from: None, to: None }, "Lunedì, martedì e mercoledì è all'IC di Borgonuovo.");
    }
    b.rule(Hard, Unavailable { teacher: t("villa"), day: 5, from: None, to: None }, "Il sabato insegna in un'altra scuola.");
    b.rule(Hard, MaxSiteChanges { teacher: t("marini"), max: 0 }, "Non ha la macchina: un solo plesso al giorno.");
    b.rule(Hard, MaxSiteChanges { teacher: t("ricci"), max: 1 }, "");
    b.rule(High, MaxSiteChanges { teacher: t("deluca"), max: 0 }, "Preferisce un solo plesso al giorno.");
    b.rule(High, MaxDailyPeriods { teacher: t("lombardi"), max: 3 }, "Vorrebbe al massimo 3 ore al giorno (con 18 ore non si può: compare un avviso).");
    b.rule(High, FreeDays { teacher: t("lombardi"), count: 1, days: vec![] }, "Vorrebbe anche un giorno libero.");
    b.rule(High, FreeDays { teacher: t("bellandi"), count: 1, days: vec![4] }, "Vorrebbe il venerdì libero.");
    b.rule(Low, Unavailable { teacher: t("conti"), day: 0, from: Some(8 * 60), to: Some(9 * 60) }, "Il lunedì porta i figli a scuola: meglio non alla prima ora.");
    b.rule(High, Unavailable { teacher: t("esposito"), day: 5, from: None, to: None }, "Il sabato preferisce essere libero.");
    b.rule(Low, MinDailyPeriods { teacher: t("fontana"), min: 2 }, "Non vuole venire a scuola per una sola ora.");
    b.rule(Low, MaxConsecutive { teacher: t("ferrara"), max: 4 }, "");
    for who in ["ferretti", "marchetti", "dangelo", "rinaldi", "moretti", "galli", "costa", "leone"] {
        b.rule(High, FreeDays { teacher: t(who), count: 1, days: vec![] }, "");
        b.rule(High, MaxWeeklyGaps { teacher: t(who), max: 2 }, "");
    }
    b.p
}
