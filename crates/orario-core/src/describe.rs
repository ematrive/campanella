//! A rule in plain words, in both languages: what the user reads in the list of rules (and,
//! later, what they confirm when a rule comes from a sentence).
use crate::model::{Constraint, Problem, Rule, Weight};
use crate::text::{DAY_EN, DAY_IT, Text, hhmm};

pub fn weight(w: Weight) -> Text {
    match w {
        Weight::Low => Text::new("preferenza", "preference"),
        Weight::High => Text::new("importante", "important"),
        Weight::Hard => Text::new("obbligatoria", "mandatory"),
    }
}

/// "Rossi: libero il mercoledì dalle 8:00 alle 10:00" (the weight is shown apart).
pub fn rule(p: &Problem, c: &Constraint) -> Text {
    let who = p.teachers.iter().find(|t| &t.id == c.rule.teacher()).map_or_else(|| c.rule.teacher().clone(), |t| t.name.clone());
    let days = |d: &[u8], names: &[&str; 6], or: &str| -> String {
        let n: Vec<&str> = d.iter().filter_map(|&x| names.get(x as usize).copied()).collect();
        match n.len() {
            0 => String::new(),
            1 => n[0].to_string(),
            _ => format!("{} {or} {}", n[..n.len() - 1].join(", "), n[n.len() - 1]),
        }
    };
    let (it, en) = match &c.rule {
        Rule::Unavailable { day, from, to, .. } => {
            let (di, de) = (DAY_IT.get(*day as usize).copied().unwrap_or("?"), DAY_EN.get(*day as usize).copied().unwrap_or("?"));
            match (from, to) {
                (None, None) => (format!("non disponibile il {di}"), format!("not available on {de}")),
                (Some(f), None) => (format!("non disponibile il {di} dalle {}", hhmm(*f)), format!("not available on {de} from {}", hhmm(*f))),
                (None, Some(t)) => (format!("non disponibile il {di} fino alle {}", hhmm(*t)), format!("not available on {de} until {}", hhmm(*t))),
                (Some(f), Some(t)) => (format!("non disponibile il {di} dalle {} alle {}", hhmm(*f), hhmm(*t)), format!("not available on {de} from {} to {}", hhmm(*f), hhmm(*t))),
            }
        }
        Rule::FreeDays { count, days: d, .. } => {
            let (n_it, n_en) = if *count == 1 { ("un giorno libero".to_string(), "one day off".to_string()) } else { (format!("{count} giorni liberi"), format!("{count} days off")) };
            if *count == 1 && d.len() == 1 {
                let i = d[0] as usize;
                (format!("il {} libero", DAY_IT.get(i).copied().unwrap_or("?")), format!("{} off", DAY_EN.get(i).copied().unwrap_or("?")))
            } else if d.is_empty() {
                (n_it, n_en)
            } else { (format!("{n_it} tra {}", days(d, &DAY_IT, "e")), format!("{n_en} among {}", days(d, &DAY_EN, "and"))) }
        }
        Rule::MaxDailyPeriods { max, .. } => (format!("al massimo {} al giorno", n(*max, "ora", "ore")), format!("at most {} a day", n(*max, "period", "periods"))),
        Rule::MinDailyPeriods { min, .. } => (format!("almeno {} nei giorni in cui lavora", n(*min, "ora", "ore")), format!("at least {} on working days", n(*min, "period", "periods"))),
        Rule::MaxWeeklyGaps { max, .. } => (format!("al massimo {} alla settimana", n(*max, "ora buca", "ore buche")), format!("at most {} a week", n(*max, "idle period", "idle periods"))),
        Rule::MaxConsecutive { max, .. } => (format!("al massimo {} di fila", n(*max, "ora", "ore")), format!("at most {} in a row", n(*max, "period", "periods"))),
        Rule::MaxSiteChanges { max, .. } => {
            if *max == 0 { ("un solo plesso al giorno".to_string(), "one site a day".to_string()) } else { (format!("al massimo {} di plesso al giorno", n(*max, "un cambio", "cambi")), format!("at most {} a day", n(*max, "one site change", "site changes"))) }
        }
    };
    Text::new(format!("{who}: {it}"), format!("{who}: {en}"))
}

/// "3 ore", and for one the singular word alone when it says the number ("un cambio").
fn n(k: u8, one: &str, many: &str) -> String {
    match k {
        1 if one.starts_with("un") || one.starts_with("one") => one.to_string(),
        1 => format!("1 {one}"),
        _ => format!("{k} {many}"),
    }
}
