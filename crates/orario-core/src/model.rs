//! The data of one school year, as the solver and the evaluator see it.
//!
//! Identifiers are plain strings (stable across saves, readable in JSON); the solver works on
//! indexes built from them (`grid.rs`). Days are 0 = Monday … 5 = Saturday; times are minutes
//! from midnight.
use serde::{Deserialize, Serialize};

pub type Id = String;

/// A school year of one institute: everything the timetable is built from.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Problem {
    pub sites: Vec<Site>,
    /// Minutes needed to go from one site to another (both directions). Missing pair: the
    /// default of `default_travel_minutes`.
    #[serde(default)]
    pub travel: Vec<Travel>,
    #[serde(default = "default_travel")]
    pub default_travel_minutes: u16,
    pub teachers: Vec<Teacher>,
    pub classes: Vec<Class>,
    #[serde(default)]
    pub resources: Vec<Resource>,
    pub activities: Vec<Activity>,
    #[serde(default)]
    pub constraints: Vec<Constraint>,
}

fn default_travel() -> u16 {
    20
}

/// School level of a site: it changes the defaults (infanzia works by shifts, not subjects).
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Level {
    Infanzia,
    Primaria,
    Secondaria,
}

/// A plesso: a building with its own daily grid of periods.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Site {
    pub id: Id,
    pub name: String,
    #[serde(default)]
    pub town: String,
    pub level: Level,
    /// Periods of each day, index 0 = Monday. An empty day is a closed day.
    pub days: Vec<Vec<Period>>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub struct Period {
    pub start: u16,
    pub end: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Travel {
    pub from: Id,
    pub to: Id,
    pub minutes: u16,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Teacher {
    pub id: Id,
    pub name: String,
    /// Weekly hours of service (18 for a full chair in the secondaria): only to warn when the
    /// assigned hours differ.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub hours: Option<u8>,
    /// Free notes (e.g. "completa all'IC di …"): not used by the solver.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub note: String,
}

/// A class (or an infanzia section) in one site.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Class {
    pub id: Id,
    pub name: String,
    pub site: Id,
    /// The periods the class is at school, as (day, period index of the site grid). Empty:
    /// every period of the site. They must all be covered by exactly one main activity.
    #[serde(default)]
    pub open: Vec<(u8, u8)>,
}

/// Something only one activity at a time can use (palestra, laboratorio).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Resource {
    pub id: Id,
    pub name: String,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum ActivityKind {
    /// Takes the class's time: main activities of a class never overlap and cover its time.
    #[default]
    Main,
    /// Runs alongside a main activity (sostegno, compresenza, potenziamento).
    Support,
}

/// A subject taught by some teachers to some classes, split into lessons.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Activity {
    pub id: Id,
    pub subject: String,
    pub teachers: Vec<Id>,
    pub classes: Vec<Id>,
    /// Length of each lesson in periods: `[2, 2, 1]` is 5 hours in three lessons.
    pub lessons: Vec<u8>,
    #[serde(default)]
    pub kind: ActivityKind,
    #[serde(default)]
    pub resource: Option<Id>,
    /// Lessons of this activity on different days (default: yes).
    #[serde(default = "yes")]
    pub spread: bool,
}

fn yes() -> bool {
    true
}

/// How much a rule counts. A hard rule still lets the solver produce a draft when it cannot be
/// met: the draft then carries a blocking warning.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, PartialOrd, Ord)]
#[serde(rename_all = "lowercase")]
pub enum Weight {
    /// Preference: nice to have.
    Low,
    /// Important: violated only if there is no other way.
    High,
    /// Mandatory.
    Hard,
}

impl Weight {
    /// Penalty for one unit of violation in the solver's objective.
    pub const fn penalty(self) -> i64 {
        match self {
            Weight::Low => 1,
            Weight::High => 20,
            Weight::Hard => 1000,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Constraint {
    pub id: Id,
    pub weight: Weight,
    pub rule: Rule,
    /// The sentence the rule was written from, if any (natural language).
    #[serde(default)]
    pub note: String,
}

/// The catalogue of rules. Every rule is about one teacher, except where said.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Rule {
    /// No lesson in this time window (whole day if `from`/`to` are missing).
    Unavailable { teacher: Id, day: u8, from: Option<u16>, to: Option<u16> },
    /// At least `count` days without lessons, chosen among `days` (all days if empty).
    FreeDays { teacher: Id, count: u8, days: Vec<u8> },
    /// At most `max` periods a day.
    MaxDailyPeriods { teacher: Id, max: u8 },
    /// On a working day, at least `min` periods.
    MinDailyPeriods { teacher: Id, min: u8 },
    /// At most `max` idle periods (ore buche) in the week.
    MaxWeeklyGaps { teacher: Id, max: u8 },
    /// At most `max` periods in a row.
    MaxConsecutive { teacher: Id, max: u8 },
    /// At most `max` changes of site in a day.
    MaxSiteChanges { teacher: Id, max: u8 },
}

impl Rule {
    pub fn teacher(&self) -> &Id {
        match self {
            Rule::Unavailable { teacher, .. }
            | Rule::FreeDays { teacher, .. }
            | Rule::MaxDailyPeriods { teacher, .. }
            | Rule::MinDailyPeriods { teacher, .. }
            | Rule::MaxWeeklyGaps { teacher, .. }
            | Rule::MaxConsecutive { teacher, .. }
            | Rule::MaxSiteChanges { teacher, .. } => teacher,
        }
    }

    pub fn teacher_mut(&mut self) -> &mut Id {
        match self {
            Rule::Unavailable { teacher, .. }
            | Rule::FreeDays { teacher, .. }
            | Rule::MaxDailyPeriods { teacher, .. }
            | Rule::MinDailyPeriods { teacher, .. }
            | Rule::MaxWeeklyGaps { teacher, .. }
            | Rule::MaxConsecutive { teacher, .. }
            | Rule::MaxSiteChanges { teacher, .. } => teacher,
        }
    }
}

/// Where one lesson is: its first period.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Hash)]
pub struct Slot {
    pub day: u8,
    pub period: u8,
}

/// A lesson in the timetable: lesson `index` of activity `activity`.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Placement {
    pub activity: Id,
    pub index: u8,
    pub slot: Option<Slot>,
    /// Set by hand: kept as is when the rest is generated again.
    #[serde(default)]
    pub pinned: bool,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Timetable {
    pub placements: Vec<Placement>,
}
