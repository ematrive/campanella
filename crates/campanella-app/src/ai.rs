//! A teacher's wish in plain words → rules of the catalogue (`Rule`), through OpenRouter
//! (OpenAI-style `chat/completions`, answer as JSON with a schema).
//!
//! Privacy: the sentence leaves the computer without names. Every teacher's name (full name, and
//! each part of it) becomes `[DOCENTE]` for the teacher the rules are for and `[ALTRO DOCENTE]`
//! for the others; the interface shows exactly what was sent. The rules come back as proposals:
//! nothing is added until the user confirms.
use std::sync::Mutex;
use std::time::Duration;

use orario_core::describe;
use orario_core::model::{Constraint, Problem, Rule, Weight};
use orario_core::text::{DAY_IT, hhmm};
use serde_json::{Value, json};

use crate::err;
use crate::error::{Error, Result};

pub const DEFAULT_URL: &str = "https://openrouter.ai/api/v1";
pub const MODEL: &str = "anthropic/claude-haiku-5.5";
pub const FALLBACK: &str = "google/gemini-3.5-flash-lite";
/// The models offered in Settings (OpenRouter ids and names; all answer with a JSON schema). The
/// first is the default; any other OpenRouter id can be written by hand.
pub const MODELS: &[(&str, &str)] = &[
    (MODEL, "Claude Haiku 5.5 (Anthropic)"),
    (FALLBACK, "Gemini 3.5 Flash Lite (Google)"),
    ("openai/gpt-5.6-luna", "GPT-5.6 Luna (OpenAI)"),
    ("mistralai/mistral-5-flash", "Mistral 5 Flash (Mistral AI)"),
    ("anthropic/claude-sonnet-5.5", "Claude Sonnet 5.5 (Anthropic)"),
];

/// The model to use: `chosen` if it looks like an OpenRouter id ("vendor/name"), else the default.
pub fn model(chosen: Option<&str>) -> Result<String> {
    let Some(m) = chosen.map(str::trim).filter(|m| !m.is_empty()) else { return Ok(MODEL.to_string()) };
    let ok = m.split_once('/').is_some_and(|(a, b)| !a.is_empty() && !b.is_empty())
        && m.chars().all(|c| c.is_ascii_alphanumeric() || "/-_.:~".contains(c));
    if !ok {
        return Err(err!("«{}» non è un modello di OpenRouter (si scrive come anthropic/claude-haiku-5.5)", "“{}” is not an OpenRouter model (it is written like anthropic/claude-haiku-5.5)", m));
    }
    Ok(m.to_string())
}

/// Where the OpenRouter key is kept: the system keychain in the app, memory in the tests.
pub trait Secrets: Send + Sync {
    fn get(&self) -> Result<Option<String>>;
    fn set(&self, key: Option<&str>) -> Result<()>;
}

#[derive(Default)]
pub struct MemorySecrets(Mutex<Option<String>>);

impl Secrets for MemorySecrets {
    fn get(&self) -> Result<Option<String>> {
        Ok(self.0.lock().unwrap().clone())
    }
    fn set(&self, key: Option<&str>) -> Result<()> {
        *self.0.lock().unwrap() = key.map(str::to_string);
        Ok(())
    }
}

/// `text` with the names of the teachers replaced (see the module's comment).
pub fn anonymize(text: &str, p: &Problem, teacher: &str) -> String {
    // Longest names first, so that "Anna Bellandi" goes before "Anna".
    let mut names: Vec<(String, &str)> = Vec::new();
    for t in &p.teachers {
        let tag = if t.id == teacher { "[DOCENTE]" } else { "[ALTRO DOCENTE]" };
        names.push((t.name.clone(), tag));
        for part in t.name.split([' ', '\'', '’']).filter(|w| w.chars().count() >= 3) {
            names.push((part.to_string(), tag));
        }
    }
    names.sort_by_key(|(n, _)| std::cmp::Reverse(n.chars().count()));
    let mut out = text.to_string();
    for (name, tag) in names {
        out = replace_word(&out, &name, tag);
    }
    out
}

/// Replaces `word` (case ignored) where it is a whole word.
fn replace_word(text: &str, word: &str, with: &str) -> String {
    let lower = text.to_lowercase();
    let w = word.to_lowercase();
    // Lower-casing can change byte lengths (rarely): then leave the text as it is.
    if w.is_empty() || lower.len() != text.len() {
        return text.to_string();
    }
    let mut out = String::new();
    let mut i = 0;
    while let Some(k) = lower[i..].find(&w) {
        let start = i + k;
        let end = start + w.len();
        let before = text[..start].chars().next_back();
        let after = text[end..].chars().next();
        let boundary = |c: Option<char>| c.is_none_or(|c| !c.is_alphanumeric());
        out.push_str(&text[i..start]);
        if boundary(before) && boundary(after) {
            out.push_str(with);
        } else {
            out.push_str(&text[start..end]);
        }
        i = end;
    }
    out.push_str(&text[i..]);
    out
}

/// The teacher's bells, by site: "Plesso Castello: lunedì–venerdì 8:00–9:00, 9:00–10:00, …".
fn bells(p: &Problem, teacher: &str) -> String {
    let sites: Vec<&str> = p.activities.iter().filter(|a| a.teachers.iter().any(|t| t == teacher)).flat_map(|a| a.classes.iter()).filter_map(|c| p.classes.iter().find(|x| &x.id == c)).map(|c| c.site.as_str()).collect();
    let mut out = Vec::new();
    for s in p.sites.iter().filter(|s| sites.is_empty() || sites.contains(&s.id.as_str())) {
        let mut groups: Vec<(Vec<usize>, String)> = Vec::new();
        for (d, periods) in s.days.iter().enumerate() {
            if periods.is_empty() {
                continue;
            }
            let ps = periods.iter().map(|q| format!("{}–{}", hhmm(q.start), hhmm(q.end))).collect::<Vec<_>>().join(", ");
            match groups.iter_mut().find(|(_, x)| *x == ps) {
                Some((days, _)) => days.push(d),
                None => groups.push((vec![d], ps)),
            }
        }
        let g: Vec<String> = groups.into_iter().map(|(days, ps)| format!("{}: {ps}", days.iter().map(|&d| DAY_IT[d]).collect::<Vec<_>>().join(", "))).collect();
        out.push(format!("- {}: {}", s.name, g.join("; ")));
    }
    out.join("\n")
}

const SYSTEM: &str = "Trasformi la richiesta di un docente sul proprio orario scolastico settimanale in regole di un catalogo fisso. I nomi sono stati tolti: [DOCENTE] è il docente a cui si riferiscono le regole. Rispondi solo con JSON secondo lo schema.

Giorni: 0 = lunedì, 1 = martedì, 2 = mercoledì, 3 = giovedì, 4 = venerdì, 5 = sabato. Orari nel formato H:MM.

Tipi di regola:
- unavailable: non può fare lezione il giorno `day`; con `from` e/o `to` solo in quella fascia (senza `from`: dall'inizio della giornata; senza `to`: fino alla fine). Una regola per ogni giorno. «Non alla prima ora» vuol dire fino alla fine della prima ora di quel giorno.
- free_days: almeno `count` giorni senza lezioni, scelti tra `days` (lista vuota: qualsiasi giorno).
- max_daily: al massimo `max` ore al giorno.
- min_daily: nei giorni in cui lavora, almeno `min` ore.
- max_gaps: al massimo `max` ore buche (ore vuote tra due lezioni) nella settimana.
- max_consecutive: al massimo `max` ore di fila.
- max_site_changes: al massimo `max` cambi di plesso al giorno (0 = un solo plesso al giorno).

Peso: hard = obbligatoria (servizio in un'altra scuola, permessi, legge 104, impegni che non si possono spostare); high = importante; low = preferenza («preferirebbe», «se possibile», «meglio»).

Quello che non rientra nel catalogo va scritto in `unsupported`, brevemente e nella lingua della richiesta, senza inventare regole. Se tutto rientra, `unsupported` è una stringa vuota.";

fn schema() -> Value {
    let int_or_null = json!({ "type": ["integer", "null"] });
    let str_or_null = json!({ "type": ["string", "null"] });
    json!({
        "type": "object",
        "properties": {
            "rules": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "type": { "type": "string", "enum": ["unavailable", "free_days", "max_daily", "min_daily", "max_gaps", "max_consecutive", "max_site_changes"] },
                        "weight": { "type": "string", "enum": ["hard", "high", "low"] },
                        "day": int_or_null, "from": str_or_null, "to": str_or_null,
                        "count": int_or_null, "days": { "type": "array", "items": { "type": "integer" } },
                        "max": int_or_null, "min": int_or_null
                    },
                    "required": ["type", "weight"]
                }
            },
            "unsupported": { "type": "string" }
        },
        "required": ["rules", "unsupported"]
    })
}

/// The request to OpenRouter (separate for the tests).
pub fn body(p: &Problem, teacher: &str, sent: &str, model: &str) -> Value {
    let user = format!("Orari delle lezioni di [DOCENTE]:\n{}\n\nRichiesta:\n{sent}", bells(p, teacher));
    json!({
        "model": model,
        // If the chosen model does not answer, OpenRouter tries another one.
        "models": [model, if model == MODEL { FALLBACK } else { MODEL }],
        "messages": [{ "role": "system", "content": SYSTEM }, { "role": "user", "content": user }],
        "response_format": { "type": "json_schema", "json_schema": { "name": "regole", "strict": false, "schema": schema() } },
        "provider": { "data_collection": "deny" },
        "temperature": 0
    })
}

fn time(v: &Value) -> Result<Option<u16>> {
    let Some(s) = v.as_str().filter(|s| !s.trim().is_empty()) else { return Ok(None) };
    let (h, m) = s.trim().split_once(':').ok_or_else(|| err!("orario non valido: {}", "invalid time: {}", s))?;
    let (h, m): (u16, u16) = (h.parse().map_err(|_| err!("orario non valido: {}", "invalid time: {}", s))?, m.parse().map_err(|_| err!("orario non valido: {}", "invalid time: {}", s))?);
    if h > 23 || m > 59 {
        return Err(err!("orario non valido: {}", "invalid time: {}", s));
    }
    Ok(Some(h * 60 + m))
}

fn small(v: &Value, name: &str) -> Result<u8> {
    v.get(name).and_then(Value::as_u64).filter(|&n| n <= 40).map(|n| n as u8).ok_or_else(|| err!("manca «{}»", "missing “{}”", name))
}

fn day(v: &Value) -> Result<u8> {
    v.get("day").and_then(Value::as_u64).filter(|&d| d <= 5).map(|d| d as u8).ok_or_else(|| err!("giorno non valido", "invalid day"))
}

/// One rule of the answer, for `teacher`.
pub fn rule_from(v: &Value, teacher: &str) -> Result<(Weight, Rule)> {
    let teacher = teacher.to_string();
    let weight = match v.get("weight").and_then(Value::as_str) {
        Some("hard") => Weight::Hard,
        Some("high") => Weight::High,
        _ => Weight::Low,
    };
    let rule = match v.get("type").and_then(Value::as_str).unwrap_or_default() {
        "unavailable" => {
            let (from, to) = (time(&v["from"])?, time(&v["to"])?);
            if let (Some(f), Some(t)) = (from, to)
                && f >= t
            {
                return Err(err!("fascia oraria vuota", "empty time window"));
            }
            Rule::Unavailable { teacher, day: day(v)?, from, to }
        }
        "free_days" => {
            let days: Vec<u8> = v.get("days").and_then(Value::as_array).map(|a| a.iter().filter_map(Value::as_u64).filter(|&d| d <= 5).map(|d| d as u8).collect()).unwrap_or_default();
            Rule::FreeDays { teacher, count: small(v, "count").unwrap_or(1).max(1), days }
        }
        "max_daily" => Rule::MaxDailyPeriods { teacher, max: small(v, "max")? },
        "min_daily" => Rule::MinDailyPeriods { teacher, min: small(v, "min")? },
        "max_gaps" => Rule::MaxWeeklyGaps { teacher, max: small(v, "max")? },
        "max_consecutive" => Rule::MaxConsecutive { teacher, max: small(v, "max")? },
        "max_site_changes" => Rule::MaxSiteChanges { teacher, max: small(v, "max")? },
        other => return Err(err!("tipo di regola sconosciuto: {}", "unknown kind of rule: {}", other)),
    };
    Ok((weight, rule))
}

/// The model's answer: the content of the first choice, as JSON (also inside ```json fences).
pub fn answer_json(v: &Value) -> Result<Value> {
    if let Some(e) = v.get("error") {
        let msg = e.get("message").and_then(Value::as_str).unwrap_or("errore");
        return Err(err!("OpenRouter: {}", "OpenRouter: {}", msg));
    }
    let content = v.pointer("/choices/0/message/content").and_then(Value::as_str).ok_or_else(|| err!("risposta dell'AI vuota", "empty answer from the AI"))?;
    let trimmed = content.trim().trim_start_matches("```json").trim_start_matches("```").trim_end_matches("```").trim();
    serde_json::from_str(trimmed).map_err(|_| err!("l'AI non ha risposto in JSON", "the AI did not answer in JSON"))
}

/// Proposals for the user to confirm: rules (with their text), what could not be turned into a
/// rule, and the sentence as it was sent.
pub fn propose(p: &Problem, teacher: &str, text: &str, answer: &Value) -> Result<Value> {
    let mut rules = Vec::new();
    let mut skipped = Vec::new();
    for r in answer.get("rules").and_then(Value::as_array).cloned().unwrap_or_default() {
        match rule_from(&r, teacher) {
            Ok((weight, rule)) => {
                let c = Constraint { id: String::new(), weight, rule, note: text.trim().to_string() };
                rules.push(json!({ "weight": c.weight, "rule": c.rule, "text": describe::rule(p, &c) }));
            }
            Err(e) => skipped.push(e),
        }
    }
    let mut unsupported = answer.get("unsupported").and_then(Value::as_str).unwrap_or_default().trim().to_string();
    if !skipped.is_empty() {
        let extra = skipped.iter().map(|e| e.it.clone()).collect::<Vec<_>>().join("; ");
        unsupported = if unsupported.is_empty() { extra } else { format!("{unsupported} ({extra})") };
    }
    Ok(json!({ "rules": rules, "unsupported": unsupported }))
}

/// Calls OpenRouter.
pub fn ask(url: &str, key: &str, body: &Value) -> Result<Value> {
    let agent: ureq::Agent = ureq::Agent::config_builder().timeout_global(Some(Duration::from_secs(90))).http_status_as_error(false).build().into();
    let endpoint = format!("{}/chat/completions", url.trim_end_matches('/'));
    let resp = agent
        .post(&endpoint)
        .header("Authorization", &format!("Bearer {key}"))
        .header("X-Title", "Campanella")
        .send_json(body)
        .map_err(|e| err!("non riesco a contattare OpenRouter: {}", "cannot reach OpenRouter: {}", e))?;
    let status = resp.status().as_u16();
    let v: Value = resp.into_body().read_json().map_err(|e| err!("risposta di OpenRouter non leggibile: {}", "unreadable answer from OpenRouter: {}", e))?;
    match status {
        200..=299 => Ok(v),
        401 | 403 => Err(err!("OpenRouter rifiuta la chiave: controllala nelle Impostazioni", "OpenRouter refuses the key: check it in Settings")),
        402 => Err(err!("credito OpenRouter esaurito", "OpenRouter credit used up")),
        _ => Err(answer_json(&v).err().unwrap_or_else(|| Error { it: format!("OpenRouter: errore {status}"), en: format!("OpenRouter: error {status}") })),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_do_not_leave() {
        let p = orario_core::demo::secondaria();
        let s = anonymize("La prof.ssa Bellandi (Anna) vuole il venerdì libero, come Chiara D'Angelo e la collega ANNA BELLANDI; Annalisa no.", &p, "bellandi");
        assert_eq!(s, "La prof.ssa [DOCENTE] ([DOCENTE]) vuole il venerdì libero, come [ALTRO DOCENTE] e la collega [DOCENTE]; Annalisa no.");
    }

    #[test]
    fn answers_become_rules() {
        let p = orario_core::demo::secondaria();
        let answer = json!({
            "rules": [
                { "type": "unavailable", "weight": "low", "day": 0, "from": null, "to": "9:00" },
                { "type": "free_days", "weight": "high", "count": 1, "days": [4] },
                { "type": "max_daily", "weight": "hard", "max": null },
                { "type": "teleport", "weight": "hard" }
            ],
            "unsupported": "vuole la 2B"
        });
        let r = propose(&p, "conti", "Il lunedì non alla prima ora, venerdì libero", &answer).unwrap();
        let rules = r["rules"].as_array().unwrap();
        assert_eq!(rules.len(), 2);
        assert_eq!(rules[0]["text"]["it"], "Paolo Conti: non disponibile il lunedì fino alle 9:00");
        assert_eq!(rules[1]["rule"], json!({ "type": "free_days", "teacher": "conti", "count": 1, "days": [4] }));
        assert_eq!(r["unsupported"], "vuole la 2B (manca «max»; tipo di regola sconosciuto: teleport)");
        let v = json!({ "choices": [{ "message": { "content": "```json\n{\"rules\":[],\"unsupported\":\"\"}\n```" } }] });
        assert_eq!(answer_json(&v).unwrap()["rules"], json!([]));
    }

    #[test]
    fn the_request_has_the_bells_and_no_names() {
        let p = orario_core::demo::secondaria();
        let sent = anonymize("Sarti il sabato non può", &p, "sarti");
        let b = body(&p, "sarti", &sent, MODEL);
        let user = b["messages"][1]["content"].as_str().unwrap();
        assert!(user.contains("- Plesso Castello: lunedì, martedì, mercoledì, giovedì, venerdì: 8:00–9:00"), "{user}");
        assert!(user.contains("- Plesso Torre: lunedì, mercoledì: 8:10–9:10"), "{user}");
        assert!(user.ends_with("[DOCENTE] il sabato non può"));
        assert!(!b.to_string().contains("Sarti"));
        assert_eq!(b["models"], json!([MODEL, FALLBACK]));
        let b = body(&p, "sarti", &sent, "openai/gpt-5.6-luna");
        assert_eq!(b["model"], "openai/gpt-5.6-luna");
        assert_eq!(b["models"], json!(["openai/gpt-5.6-luna", MODEL]));
    }

    #[test]
    fn the_model_is_an_openrouter_id() {
        assert_eq!(model(None).unwrap(), MODEL);
        assert_eq!(model(Some("  ")).unwrap(), MODEL);
        assert_eq!(model(Some(" mistralai/mistral-5-flash ")).unwrap(), "mistralai/mistral-5-flash");
        assert_eq!(model(Some("~anthropic/claude-haiku-latest")).unwrap(), "~anthropic/claude-haiku-latest");
        assert!(model(Some("haiku")).is_err());
        assert!(model(Some("anthropic/claude haiku")).is_err());
        assert!(MODELS.iter().all(|(id, _)| model(Some(id)).is_ok()));
    }
}
