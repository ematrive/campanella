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

/// For texts about many teachers: each teacher gets a code (D1, D2… in the order of the data). Full
/// names, and each part of a name that belongs to one teacher only, become the code; parts shared
/// by several teachers (two "Anna") become `[DOCENTE?]`. Codes in the answer become names again.
pub struct Pseudonyms {
    /// (teacher id, name, code)
    teachers: Vec<(String, String, String)>,
    /// name or part of it → code or `[DOCENTE?]`, longest first
    words: Vec<(String, String)>,
}

pub const AMBIGUOUS: &str = "[DOCENTE?]";

impl Pseudonyms {
    pub fn new(p: &Problem) -> Pseudonyms {
        let teachers: Vec<(String, String, String)> = p.teachers.iter().enumerate().map(|(i, t)| (t.id.clone(), t.name.clone(), format!("D{}", i + 1))).collect();
        let mut words: Vec<(String, String)> = Vec::new();
        let mut parts: Vec<(String, String)> = Vec::new();
        for (_, name, code) in &teachers {
            words.push((name.clone(), code.clone()));
            for part in name.split([' ', '\'', '’']).filter(|w| w.chars().count() >= 3) {
                parts.push((part.to_lowercase(), code.clone()));
            }
        }
        for (part, code) in &parts {
            if words.iter().any(|(w, _)| w.to_lowercase() == *part) {
                continue;
            }
            let shared = parts.iter().any(|(p2, c2)| p2 == part && c2 != code);
            words.push((part.clone(), if shared { AMBIGUOUS.to_string() } else { code.clone() }));
        }
        words.sort_by_key(|(n, _)| std::cmp::Reverse(n.chars().count()));
        Pseudonyms { teachers, words }
    }

    /// `text` without names.
    pub fn hide(&self, text: &str) -> String {
        let mut out = text.to_string();
        for (name, with) in &self.words {
            out = replace_word(&out, name, with);
        }
        out
    }

    pub fn code(&self, teacher: &str) -> &str {
        self.teachers.iter().find(|(id, _, _)| id == teacher).map_or("", |(_, _, c)| c.as_str())
    }

    /// The teacher (id) of a code, if it is one.
    pub fn teacher(&self, code: &str) -> Option<&str> {
        self.teachers.iter().find(|(_, _, c)| c.eq_ignore_ascii_case(code.trim())).map(|(id, _, _)| id.as_str())
    }

    /// The answer with names in place of codes.
    pub fn restore(&self, text: &str) -> String {
        let mut out = text.to_string();
        for (_, name, code) in self.teachers.iter().rev() {
            out = replace_word(&out, code, name);
        }
        out
    }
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

/// The sites where a teacher teaches (ids).
pub fn sites_of<'a>(p: &'a Problem, teacher: &str) -> Vec<&'a str> {
    let mut out: Vec<&str> = p.activities.iter().filter(|a| a.teachers.iter().any(|t| t == teacher)).flat_map(|a| a.classes.iter()).filter_map(|c| p.classes.iter().find(|x| &x.id == c)).map(|c| c.site.as_str()).collect();
    out.sort();
    out.dedup();
    out
}

/// The bells, by site: "Plesso Castello: lunedì–venerdì 8:00–9:00, 9:00–10:00, …". Only the
/// teacher's sites if `teacher` is not empty.
pub fn bells(p: &Problem, teacher: &str) -> String {
    let sites = if teacher.is_empty() { Vec::new() } else { sites_of(p, teacher) };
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

";

/// The catalogue of rules, as the AI is told it (shared by the requests about rules).
pub const CATALOGUE: &str = "Giorni: 0 = lunedì, 1 = martedì, 2 = mercoledì, 3 = giovedì, 4 = venerdì, 5 = sabato. Orari nel formato H:MM.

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

/// The JSON schema of a list of rules (shared by the requests about rules).
pub fn rules_schema() -> Value {
    let int_or_null = json!({ "type": ["integer", "null"] });
    let str_or_null = json!({ "type": ["string", "null"] });
    json!({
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
    })
}

fn schema() -> Value {
    json!({
        "type": "object",
        "properties": { "rules": rules_schema(), "unsupported": { "type": "string" } },
        "required": ["rules", "unsupported"]
    })
}

/// A request to OpenRouter: instructions, the user's message, the answer as JSON with `schema`
/// (`name` tells the requests apart, also for the fake OpenRouter of the tests).
pub fn request(model: &str, system: &str, user: &str, name: &str, schema: Value) -> Value {
    json!({
        "model": model,
        // If the chosen model does not answer, OpenRouter tries another one.
        "models": [model, if model == MODEL { FALLBACK } else { MODEL }],
        "messages": [{ "role": "system", "content": system }, { "role": "user", "content": user }],
        "response_format": { "type": "json_schema", "json_schema": { "name": name, "strict": false, "schema": schema } },
        "provider": { "data_collection": "deny" },
        "temperature": 0
    })
}

/// Sends a request and reads the answer's JSON.
pub fn complete(url: &str, key: &str, body: &Value) -> Result<Value> {
    answer_json(&ask(url, key, body)?)
}

/// The request to OpenRouter for one teacher's sentence (separate for the tests).
pub fn body(p: &Problem, teacher: &str, sent: &str, model: &str) -> Value {
    let user = format!("Orari delle lezioni di [DOCENTE]:\n{}\n\nRichiesta:\n{sent}", bells(p, teacher));
    request(model, &format!("{SYSTEM}{CATALOGUE}"), &user, "regole", schema())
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

const SYSTEM_BATCH: &str = "Ricevi le richieste di più docenti sul proprio orario scolastico settimanale (risposte a un modulo, email, appunti) e le trasformi, docente per docente, in regole di un catalogo fisso. I nomi sono stati sostituiti da codici: D1, D2… sono i docenti (l'elenco, con i plessi in cui insegnano, è nel messaggio); [DOCENTE?] è un nome che corrisponde a più docenti. Rispondi solo con JSON secondo lo schema.

Per ogni docente che chiede qualcosa, un elemento di `requests`: `teacher` = il suo codice; `quote` = le sue parole, copiate dal testo; `rules`; `unsupported`. Un docente compare una volta sola. Le richieste di cui non si capisce il docente (senza codice, o con [DOCENTE?]) vanno in `unassigned`, citate.

";

fn batch_schema() -> Value {
    json!({
        "type": "object",
        "properties": {
            "requests": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": { "teacher": { "type": "string" }, "quote": { "type": "string" }, "rules": rules_schema(), "unsupported": { "type": "string" } },
                    "required": ["teacher", "quote", "rules", "unsupported"]
                }
            },
            "unassigned": { "type": "array", "items": { "type": "string" } }
        },
        "required": ["requests", "unassigned"]
    })
}

/// The request for the requests of many teachers at once (`sent`: the text without names).
pub fn batch_body(p: &Problem, ps: &Pseudonyms, sent: &str, model: &str) -> Value {
    let site_name = |id: &str| p.sites.iter().find(|s| s.id == id).map_or(id.to_string(), |s| s.name.clone());
    let list: Vec<String> = p.teachers.iter().map(|t| format!("- {} ({})", ps.code(&t.id), sites_of(p, &t.id).iter().map(|s| site_name(s)).collect::<Vec<_>>().join(", "))).collect();
    let user = format!("Docenti:\n{}\n\nOrari delle lezioni:\n{}\n\nRichieste:\n{sent}", list.join("\n"), bells(p, ""));
    request(model, &format!("{SYSTEM_BATCH}{CATALOGUE}"), &user, "richieste", batch_schema())
}

/// Proposals for the requests of many teachers: by teacher (names back in place), each rule
/// marked if the data already have it; what cannot be given to a teacher apart.
pub fn propose_batch(p: &Problem, ps: &Pseudonyms, answer: &Value) -> Result<Value> {
    let mut by: Vec<(String, Vec<String>, Vec<Value>, Vec<String>)> = Vec::new();
    let mut unassigned: Vec<String> = answer.get("unassigned").and_then(Value::as_array).map(|a| a.iter().filter_map(Value::as_str).map(|x| ps.restore(x.trim())).filter(|x| !x.is_empty()).collect()).unwrap_or_default();
    for item in answer.get("requests").and_then(Value::as_array).cloned().unwrap_or_default() {
        let quote = ps.restore(item.get("quote").and_then(Value::as_str).unwrap_or_default().trim());
        let Some(teacher) = item.get("teacher").and_then(Value::as_str).and_then(|c| ps.teacher(c)) else {
            if !quote.is_empty() {
                unassigned.push(quote);
            }
            continue;
        };
        let one = propose(p, teacher, &quote, &item)?;
        let rules: Vec<Value> = one["rules"]
            .as_array()
            .cloned()
            .unwrap_or_default()
            .into_iter()
            .map(|mut r| {
                let rule: Option<Rule> = serde_json::from_value(r["rule"].clone()).ok();
                r["exists"] = json!(rule.is_some_and(|rule| p.constraints.iter().any(|c| c.rule == rule)));
                r
            })
            .collect();
        let unsupported = ps.restore(one["unsupported"].as_str().unwrap_or_default());
        match by.iter_mut().find(|(t, ..)| t == teacher) {
            Some((_, q, r, u)) => {
                q.push(quote);
                r.extend(rules);
                u.push(unsupported);
            }
            None => by.push((teacher.to_string(), vec![quote], rules, vec![unsupported])),
        }
    }
    let name = |id: &str| p.teachers.iter().find(|t| t.id == id).map_or(id.to_string(), |t| t.name.clone());
    by.sort_by_key(|(t, ..)| name(t));
    let requests: Vec<Value> = by
        .into_iter()
        .map(|(t, q, r, u)| {
            let join = |v: Vec<String>, sep: &str| v.into_iter().filter(|x| !x.is_empty()).collect::<Vec<_>>().join(sep);
            json!({ "teacher": t, "name": name(&t), "quote": join(q, " / "), "rules": r, "unsupported": join(u, "; ") })
        })
        .collect();
    Ok(json!({ "requests": requests, "unassigned": unassigned }))
}

const SYSTEM_EXPLAIN: &str = "Aiuti il referente dell'orario di una scuola a capire gli avvisi dell'orario settimanale dei docenti, preparato da un programma, e a decidere cosa fare. I docenti sono indicati con codici (D1, D2…): usali così come sono. Rispondi solo con JSON secondo lo schema.

`summary`: due o tre frasi su come sta l'orario nel complesso. `items`: gli avvisi più importanti (al massimo 8, i bloccanti per primi; avvisi simili insieme), ognuno con `warning` (l'avviso, in breve), `why` (perché succede, guardando le regole dei docenti coinvolti e i loro orari) e `advice` (cosa può fare il referente: parlare con il docente per alleggerire una regola, accettare l'avviso, cambiare un dato…; se il programma ha già verificato un rimedio, citalo con i suoi numeri). Linguaggio semplice, frasi brevi, niente gergo tecnico, niente invenzioni: se non sai perché, dillo.";

fn explain_schema() -> Value {
    json!({
        "type": "object",
        "properties": {
            "summary": { "type": "string" },
            "items": { "type": "array", "items": { "type": "object", "properties": { "warning": { "type": "string" }, "why": { "type": "string" }, "advice": { "type": "string" } }, "required": ["warning", "why", "advice"] } }
        },
        "required": ["summary", "items"]
    })
}

pub fn weight_it(w: Weight) -> &'static str {
    match w {
        Weight::Hard => "obbligatoria",
        Weight::High => "importante",
        Weight::Low => "preferenza",
    }
}

/// The message for the explanation of the warnings (names already hidden by the caller through
/// `ps`): warnings, rules of the teachers in them, remedies already checked.
pub fn explain_message(p: &Problem, report: &orario_core::eval::Report, found: &[crate::remedies::Remedy], ps: &Pseudonyms) -> String {
    use orario_core::eval::Severity;
    let sev = |s: Severity| match s {
        Severity::Blocking => "bloccante",
        Severity::Serious => "grave",
        Severity::Minor => "lieve",
    };
    let mut bad: Vec<_> = report.violations.iter().filter(|v| v.severity >= Severity::Serious).collect();
    bad.sort_by_key(|v| std::cmp::Reverse(v.severity));
    let warnings: Vec<String> = bad.iter().take(40).map(|v| format!("- {}: {}", sev(v.severity), v.text.it)).collect();
    let teachers: Vec<&String> = bad.iter().flat_map(|v| v.teachers.iter()).collect();
    let rules: Vec<String> = p.constraints.iter().filter(|c| teachers.contains(&c.rule.teacher())).map(|c| format!("- [{}] {}", weight_it(c.weight), describe::rule(p, c).it)).collect();
    let hours: Vec<String> = p
        .teachers
        .iter()
        .filter(|t| teachers.contains(&&t.id))
        .map(|t| {
            let n: u32 = p.activities.iter().filter(|a| a.teachers.contains(&t.id)).map(|a| a.lessons.iter().map(|&l| l as u32).sum::<u32>()).sum();
            format!("- {}: {n} ore di lezione a settimana, plessi: {}", t.name, sites_of(p, &t.id).iter().map(|s| p.sites.iter().find(|x| &x.id == s).map_or(s.to_string(), |x| x.name.clone())).collect::<Vec<_>>().join(", "))
        })
        .collect();
    let remedies: Vec<String> = found
        .iter()
        .map(|r| {
            let what = match (&r.rule, r.to) {
                (Some(rule), Some(to)) => format!("la regola «{}» diventa {}", rule.it, weight_it(to)),
                _ => "stesse regole, orario ricalcolato".to_string(),
            };
            format!("- {what}: bloccanti da {} a {}, gravi da {} a {}, {} lezioni spostate", r.before.blocking, r.after.blocking, r.before.serious, r.after.serious, r.moved)
        })
        .collect();
    let none = |v: &Vec<String>| if v.is_empty() { "- nessuno".to_string() } else { v.join("\n") };
    ps.hide(&format!(
        "Avvisi dell'orario:\n{}\n\nRegole dei docenti coinvolti:\n{}\n\nDocenti coinvolti:\n{}\n\nRimedi già verificati dal programma (una regola alleggerita e l'orario ricalcolato):\n{}\n\nOrari delle lezioni:\n{}",
        none(&warnings),
        none(&rules),
        none(&hours),
        none(&remedies),
        bells(p, "")
    ))
}

/// The request for the explanation, the answer in `lang` ("it" or "en").
pub fn explain_body(sent: &str, lang: &str, model: &str) -> Value {
    let lang = if lang == "en" { "Write the answer in English." } else { "Scrivi la risposta in italiano." };
    request(model, &format!("{SYSTEM_EXPLAIN}\n\n{lang}"), sent, "spiegazione", explain_schema())
}

/// The explanation with names in place of codes.
pub fn explain_answer(ps: &Pseudonyms, answer: &Value) -> Value {
    let s = |v: &Value| ps.restore(v.as_str().unwrap_or_default().trim());
    let items: Vec<Value> = answer.get("items").and_then(Value::as_array).cloned().unwrap_or_default().iter().map(|i| json!({ "warning": s(&i["warning"]), "why": s(&i["why"]), "advice": s(&i["advice"]) })).collect();
    json!({ "summary": s(&answer["summary"]), "items": items })
}

const SYSTEM_COMPARE: &str = "Aiuti il referente dell'orario di una scuola a scegliere tra due bozze dell'orario settimanale dei docenti, A e B, preparate da un programma. Ricevi le differenze già calcolate. I docenti sono indicati con codici (D1, D2…): usali così come sono. Rispondi solo con JSON secondo lo schema.

`summary`: due o tre frasi: quale bozza sembra migliore e perché, o se si equivalgono. `points`: da tre a sei punti brevi su chi ci guadagna e chi ci perde (giorni liberi, ore buche, cambi di plesso, regole rispettate), i più importanti per primi. Linguaggio semplice, niente gergo tecnico, niente invenzioni: usa solo i numeri che ricevi.";

fn compare_schema() -> Value {
    json!({
        "type": "object",
        "properties": { "summary": { "type": "string" }, "points": { "type": "array", "items": { "type": "string" } } },
        "required": ["summary", "points"]
    })
}

/// The message for the comparison of two drafts, names hidden.
pub fn compare_message(c: &crate::compare::Comparison, ps: &Pseudonyms) -> String {
    let counts = |k: &crate::remedies::Counts| format!("{} bloccanti, {} gravi, {} lievi", k.blocking, k.serious, k.minor);
    let teachers: Vec<String> = c
        .teachers
        .iter()
        .map(|t| format!("- {}: giorni di scuola {} → {}, giorni liberi {} → {}, ore buche {} → {}, cambi di plesso {} → {}, avvisi {} → {}", t.name, t.a.days, t.b.days, t.a.free, t.b.free, t.a.gaps, t.b.gaps, t.a.changes, t.b.changes, t.a.warnings, t.b.warnings))
        .collect();
    let yes = |b: bool| if b { "rispettata" } else { "non rispettata" };
    let rules: Vec<String> = c.rules.iter().map(|r| format!("- {}: in A {}, in B {}", r.text.it, yes(r.a), yes(r.b))).collect();
    let none = |v: &Vec<String>| if v.is_empty() { "- nessuna differenza".to_string() } else { v.join("\n") };
    ps.hide(&format!(
        "Avvisi: A {}; B {}.\nLezioni in un posto diverso: {}.\n\nDocenti con differenze (A → B):\n{}\n\nRegole rispettate in una bozza e non nell'altra:\n{}",
        counts(&c.a),
        counts(&c.b),
        c.moved,
        none(&teachers),
        none(&rules)
    ))
}

pub fn compare_body(sent: &str, lang: &str, model: &str) -> Value {
    let lang = if lang == "en" { "Write the answer in English." } else { "Scrivi la risposta in italiano." };
    request(model, &format!("{SYSTEM_COMPARE}\n\n{lang}"), sent, "confronto", compare_schema())
}

pub fn compare_answer(ps: &Pseudonyms, answer: &Value) -> Value {
    let points: Vec<String> = answer.get("points").and_then(Value::as_array).cloned().unwrap_or_default().iter().filter_map(Value::as_str).map(|p| ps.restore(p.trim())).collect();
    json!({ "summary": ps.restore(answer["summary"].as_str().unwrap_or_default().trim()), "points": points })
}

const SYSTEM_HELP: &str = "Rispondi alle domande su come si usa Campanella, un programma per preparare l'orario settimanale dei docenti di una scuola, usando solo il manuale che ricevi. Se il manuale non lo dice, dillo e suggerisci il capitolo più vicino. Risposta breve e pratica, in Markdown (passi numerati se servono), con i nomi dei pulsanti in grassetto come nel manuale; alla fine i capitoli da leggere, come link Markdown al loro file, per esempio [Le regole dei docenti](04-regole.md). Rispondi solo con JSON secondo lo schema.";

/// A chapter of the manual, as the interface sends it.
#[derive(Debug, Clone, serde::Deserialize)]
pub struct Chapter {
    pub file: String,
    pub text: String,
}

/// The request for a question about using the app: the manual (without pictures) and the
/// question; nothing about the school.
pub fn help_body(question: &str, chapters: &[Chapter], lang: &str, model: &str) -> Value {
    let manual: Vec<String> = chapters
        .iter()
        .map(|c| {
            let text: Vec<&str> = c.text.lines().filter(|l| !l.trim_start().starts_with("![")).collect();
            format!("=== {} ===\n{}", c.file, text.join("\n"))
        })
        .collect();
    let lang = if lang == "en" { "Write the answer in English." } else { "Scrivi la risposta in italiano." };
    let schema = json!({ "type": "object", "properties": { "answer": { "type": "string" } }, "required": ["answer"] });
    request(model, &format!("{SYSTEM_HELP}\n\n{lang}"), &format!("Manuale:\n\n{}\n\nDomanda: {question}", manual.join("\n\n")), "guida", schema)
}

/// Who answers: OpenRouter with the key, or an agent installed on the computer.
pub enum Engine {
    OpenRouter { url: String, key: Option<String>, model: String },
    Agent { kind: crate::agents::Kind, path: std::path::PathBuf },
}

impl Engine {
    /// The OpenRouter model (the request carries one whoever answers).
    pub fn model(&self) -> &str {
        match self {
            Engine::OpenRouter { model, .. } => model,
            Engine::Agent { .. } => MODEL,
        }
    }
    /// What the interface shows after «Inviato a».
    pub fn label(&self) -> String {
        match self {
            Engine::OpenRouter { model, .. } => model.clone(),
            Engine::Agent { kind, .. } => kind.name().to_string(),
        }
    }
    pub fn complete(&self, body: &Value) -> Result<Value> {
        match self {
            Engine::OpenRouter { url, key, .. } => {
                let key = key.as_deref().ok_or_else(|| err!("manca la chiave di OpenRouter: inseriscila nelle Impostazioni", "the OpenRouter key is missing: enter it in Settings"))?;
                complete(url, key, body)
            }
            Engine::Agent { kind, path } => crate::agents::complete(*kind, path, body),
        }
    }
}

/// The request of «Prova» in Settings: the smallest answer.
pub fn test_body(model: &str) -> Value {
    let schema = json!({ "type": "object", "properties": { "ok": { "type": "string" } }, "required": ["ok"] });
    request(model, "Rispondi solo con JSON secondo lo schema.", "Rispondi con {\"ok\": \"sì\"}.", "prova", schema)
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
    fn pseudonyms_hide_and_restore() {
        let mut p = orario_core::demo::secondaria();
        let anna = p.teachers.iter().find(|t| t.id == "bellandi").unwrap().clone();
        let mut other = anna.clone();
        other.id = "anna2".into();
        other.name = "Anna Zeta".into();
        p.teachers.push(other);
        let ps = Pseudonyms::new(&p);
        let d = ps.code("bellandi").to_string();
        let z = ps.code("anna2").to_string();
        let hidden = ps.hide("Bellandi: libero il venerdì. Anna Zeta: niente prima ora. Anna invece no. Chiara D'Angelo ok.");
        assert!(!hidden.contains("Bellandi") && !hidden.contains("Anna") && !hidden.contains("Zeta") && !hidden.contains("Angelo"), "{hidden}");
        assert!(hidden.starts_with(&format!("{d}: libero")), "{hidden}");
        assert!(hidden.contains(&format!("{z}: niente")) && hidden.contains("[DOCENTE?] invece"), "{hidden}");
        assert_eq!(ps.teacher(&d), Some("bellandi"));
        assert_eq!(ps.teacher("D999"), None);
        assert_eq!(ps.restore(&format!("{d} e {z}")), "Anna Bellandi e Anna Zeta");
        // D1 is not a piece of D12.
        assert_eq!(ps.restore("D12x D1"), format!("D12x {}", p.teachers[0].name));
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
