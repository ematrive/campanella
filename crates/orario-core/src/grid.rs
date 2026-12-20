//! The problem turned into indexes: lessons, where each can start, which periods it takes, and
//! which pairs of lessons of one teacher cannot both happen (same time, or not enough time to
//! travel between sites). Shared by the evaluator and the solver, so that both read the rules
//! the same way.
use std::collections::{HashMap, HashSet};

use crate::model::*;
use crate::text::Text;

pub const DAYS: usize = 6;

#[derive(Debug, Clone)]
pub struct Lesson {
    pub activity: usize,
    pub index: u8,
    pub len: u8,
    pub site: usize,
    /// Possible starts, as slots of the site grid.
    pub starts: Vec<Slot>,
}

/// A problem in the input that is not about the timetable but about the data (unknown ids,
/// hours that do not add up). Shown before generating.
#[derive(Debug, Clone, serde::Serialize)]
pub struct DataIssue {
    pub blocking: bool,
    pub text: Text,
}

pub struct Grid<'a> {
    pub p: &'a Problem,
    pub lessons: Vec<Lesson>,
    pub site_ix: HashMap<&'a str, usize>,
    pub teacher_ix: HashMap<&'a str, usize>,
    pub class_ix: HashMap<&'a str, usize>,
    pub resource_ix: HashMap<&'a str, usize>,
    pub activity_ix: HashMap<&'a str, usize>,
    /// Teachers of each activity, classes of each activity, as indexes.
    pub act_teachers: Vec<Vec<usize>>,
    pub act_classes: Vec<Vec<usize>>,
    pub act_resource: Vec<Option<usize>>,
    /// Open periods of each class.
    pub class_open: Vec<HashSet<Slot>>,
    pub class_site: Vec<usize>,
    /// Lessons of each teacher.
    pub teacher_lessons: Vec<Vec<usize>>,
    /// Sites each teacher works in.
    pub teacher_sites: Vec<Vec<usize>>,
    /// Most periods in a day of any site: the length of a teacher's day axis.
    pub max_periods: usize,
    /// A teacher's day is counted (gaps, periods in a row) on the grid of their main site: each
    /// period of their other sites maps to the main-site period it overlaps most in time.
    /// `axis[t][(site, day, period)]`.
    pub axis: Vec<HashMap<(usize, u8, u8), u8>>,
    pub issues: Vec<DataIssue>,
}

impl<'a> Grid<'a> {
    pub fn new(p: &'a Problem) -> Self {
        let mut issues = Vec::new();
        let site_ix: HashMap<&str, usize> = p.sites.iter().enumerate().map(|(i, s)| (s.id.as_str(), i)).collect();
        let teacher_ix: HashMap<&str, usize> = p.teachers.iter().enumerate().map(|(i, s)| (s.id.as_str(), i)).collect();
        let class_ix: HashMap<&str, usize> = p.classes.iter().enumerate().map(|(i, s)| (s.id.as_str(), i)).collect();
        let resource_ix: HashMap<&str, usize> = p.resources.iter().enumerate().map(|(i, s)| (s.id.as_str(), i)).collect();
        let activity_ix: HashMap<&str, usize> = p.activities.iter().enumerate().map(|(i, s)| (s.id.as_str(), i)).collect();
        let max_periods = p.sites.iter().flat_map(|s| s.days.iter().map(|d| d.len())).max().unwrap_or(0);

        let mut class_site = Vec::new();
        let mut class_open = Vec::new();
        for c in &p.classes {
            let site = *site_ix.get(c.site.as_str()).unwrap_or_else(|| {
                issues.push(DataIssue { blocking: true, text: Text::new(format!("La classe {} è in un plesso che non esiste", c.name), format!("Class {} is in a site that does not exist", c.name)) });
                &0
            });
            class_site.push(site);
            let open: HashSet<Slot> = if c.open.is_empty() {
                p.sites.get(site).map(|s| all_slots(s)).unwrap_or_default()
            } else {
                c.open.iter().map(|&(day, period)| Slot { day, period }).collect()
            };
            class_open.push(open);
        }

        let mut act_teachers = Vec::new();
        let mut act_classes = Vec::new();
        let mut act_resource = Vec::new();
        let mut lessons = Vec::new();
        let mut teacher_lessons = vec![Vec::new(); p.teachers.len()];
        let mut teacher_sites: Vec<Vec<usize>> = vec![Vec::new(); p.teachers.len()];
        for (ai, a) in p.activities.iter().enumerate() {
            let teachers: Vec<usize> = a
                .teachers
                .iter()
                .filter_map(|t| {
                    let ix = teacher_ix.get(t.as_str()).copied();
                    if ix.is_none() {
                        issues.push(DataIssue { blocking: true, text: Text::new(format!("{}: insegnante sconosciuto «{t}»", a.subject), format!("{}: unknown teacher «{t}»", a.subject)) });
                    }
                    ix
                })
                .collect();
            let classes: Vec<usize> = a
                .classes
                .iter()
                .filter_map(|c| {
                    let ix = class_ix.get(c.as_str()).copied();
                    if ix.is_none() {
                        issues.push(DataIssue { blocking: true, text: Text::new(format!("{}: classe sconosciuta «{c}»", a.subject), format!("{}: unknown class «{c}»", a.subject)) });
                    }
                    ix
                })
                .collect();
            let resource = a.resource.as_ref().and_then(|r| resource_ix.get(r.as_str()).copied());
            let site = classes.first().map(|&c| class_site[c]).unwrap_or(0);
            if classes.iter().any(|&c| class_site[c] != site) {
                issues.push(DataIssue { blocking: true, text: Text::new(format!("{}: le classi sono in plessi diversi", a.subject), format!("{}: the classes are in different sites", a.subject)) });
            }
            for &t in &teachers {
                if !teacher_sites[t].contains(&site) {
                    teacher_sites[t].push(site);
                }
            }
            for (li, &len) in a.lessons.iter().enumerate() {
                let starts = match p.sites.get(site) {
                    Some(s) => possible_starts(s, len, &classes.iter().map(|&c| &class_open[c]).collect::<Vec<_>>()),
                    None => Vec::new(),
                };
                if starts.is_empty() {
                    issues.push(DataIssue {
                        blocking: true,
                        text: Text::new(
                            format!("{} ({}): nessun posto per una lezione di {len} ore", a.subject, class_names(p, &classes)),
                            format!("{} ({}): no room for a lesson of {len} periods", a.subject, class_names(p, &classes)),
                        ),
                    });
                }
                for &t in &teachers {
                    teacher_lessons[t].push(lessons.len());
                }
                lessons.push(Lesson { activity: ai, index: li as u8, len, site, starts });
            }
            act_teachers.push(teachers);
            act_classes.push(classes);
            act_resource.push(resource);
        }

        // Main hours of each class must fill its time exactly.
        for (ci, c) in p.classes.iter().enumerate() {
            let hours: usize = p
                .activities
                .iter()
                .enumerate()
                .filter(|(ai, a)| a.kind == ActivityKind::Main && act_classes[*ai].contains(&ci))
                .map(|(_, a)| a.lessons.iter().map(|&l| l as usize).sum::<usize>())
                .sum();
            let open = class_open[ci].len();
            if hours != open {
                issues.push(DataIssue {
                    blocking: hours > open,
                    text: Text::new(
                        format!("Classe {}: {hours} ore di lezione per {open} ore di scuola", c.name),
                        format!("Class {}: {hours} lesson periods for {open} school periods", c.name),
                    ),
                });
            }
        }

        // Hours of service that do not match the hours assigned (a warning, not an error: a
        // teacher may complete elsewhere or have hours "a disposizione").
        for (ti, t) in p.teachers.iter().enumerate() {
            let Some(want) = t.hours else { continue };
            let got: usize = teacher_lessons[ti].iter().map(|&l| lessons[l].len as usize).sum();
            if got != want as usize {
                issues.push(DataIssue {
                    blocking: false,
                    text: Text::new(format!("{}: {got} ore assegnate su {want} di servizio", t.name), format!("{}: {got} periods assigned of {want} of service", t.name)),
                });
            }
        }

        let axis = (0..p.teachers.len()).map(|t| teacher_axis(p, &lessons, &teacher_lessons[t], &teacher_sites[t])).collect();

        Grid { p, lessons, site_ix, teacher_ix, class_ix, resource_ix, activity_ix, act_teachers, act_classes, act_resource, class_open, class_site, teacher_lessons, teacher_sites, max_periods, axis, issues }
    }

    pub fn period(&self, site: usize, day: u8, period: u8) -> Period {
        self.p.sites[site].days[day as usize][period as usize]
    }

    /// Minutes from the start of its first period to the end of its last one.
    pub fn span(&self, lesson: usize, s: Slot) -> (u16, u16) {
        let l = &self.lessons[lesson];
        let a = self.period(l.site, s.day, s.period);
        let b = self.period(l.site, s.day, s.period + l.len - 1);
        (a.start, b.end)
    }

    pub fn travel(&self, a: usize, b: usize) -> u16 {
        if a == b {
            return 0;
        }
        let (ia, ib) = (&self.p.sites[a].id, &self.p.sites[b].id);
        self.p
            .travel
            .iter()
            .find(|t| (&t.from == ia && &t.to == ib) || (&t.from == ib && &t.to == ia))
            .map(|t| t.minutes)
            .unwrap_or(self.p.default_travel_minutes)
    }

    /// Whether one teacher can not do period `pa` of site `a` and period `pb` of site `b` on the
    /// same day: they overlap, or there is not enough time to travel between them.
    pub fn periods_clash(&self, a: usize, pa: Period, b: usize, pb: Period) -> bool {
        let t = self.travel(a, b);
        !(pa.end + t <= pb.start || pb.end + t <= pa.start)
    }

    /// Days at least one of the teacher's sites is open: free days are counted among these.
    pub fn teacher_open_days(&self, t: usize) -> Vec<usize> {
        (0..DAYS).filter(|&d| self.teacher_sites[t].iter().any(|&s| self.p.sites[s].days.get(d).is_some_and(|ps| !ps.is_empty()))).collect()
    }

    pub fn lesson_name(&self, lesson: usize) -> String {
        let l = &self.lessons[lesson];
        let a = &self.p.activities[l.activity];
        format!("{} {}", a.subject, class_names(self.p, &self.act_classes[l.activity]))
    }
}

/// See `Grid::axis`. The main site is the one with most lessons of the teacher; on a day it is
/// closed, the other sites keep their own period numbers.
fn teacher_axis(p: &Problem, lessons: &[Lesson], mine: &[usize], sites: &[usize]) -> HashMap<(usize, u8, u8), u8> {
    let mut out = HashMap::new();
    let Some(&main) = sites.iter().max_by_key(|&&s| (mine.iter().filter(|&&l| lessons[l].site == s).count(), std::cmp::Reverse(s))) else { return out };
    for &s in sites {
        for (d, periods) in p.sites[s].days.iter().enumerate() {
            let reference = p.sites[main].days.get(d).filter(|r| !r.is_empty());
            for (q, per) in periods.iter().enumerate() {
                let ix = match reference {
                    Some(r) if s != main => {
                        let overlap = |x: &Period| (per.end.min(x.end) as i32 - per.start.max(x.start) as i32).max(0);
                        let distance = |x: &Period| (per.start as i32 - x.start as i32).abs();
                        (0..r.len()).max_by_key(|&i| (overlap(&r[i]), -distance(&r[i]))).unwrap_or(q)
                    }
                    _ => q,
                };
                out.insert((s, d as u8, q as u8), ix as u8);
            }
        }
    }
    out
}

pub fn class_names(p: &Problem, classes: &[usize]) -> String {
    classes.iter().map(|&c| p.classes[c].name.as_str()).collect::<Vec<_>>().join("+")
}

fn all_slots(s: &Site) -> HashSet<Slot> {
    s.days.iter().enumerate().flat_map(|(d, ps)| (0..ps.len()).map(move |p| Slot { day: d as u8, period: p as u8 })).collect()
}

/// Starts where `len` periods in a row fit in the day and in the open time of every class.
fn possible_starts(site: &Site, len: u8, open: &[&HashSet<Slot>]) -> Vec<Slot> {
    let mut out = Vec::new();
    for (d, periods) in site.days.iter().enumerate() {
        let n = periods.len();
        for p in 0..n {
            if p + len as usize > n {
                break;
            }
            // A lesson longer than one period does not straddle a long break (e.g. lunch).
            let joined = (p..p + len as usize - 1).all(|q| periods[q + 1].start.saturating_sub(periods[q].end) <= 30);
            let fits = (p..p + len as usize).all(|q| open.iter().all(|o| o.contains(&Slot { day: d as u8, period: q as u8 })));
            if joined && fits {
                out.push(Slot { day: d as u8, period: p as u8 });
            }
        }
    }
    out
}
