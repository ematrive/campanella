//! The «Assistente» column: a conversation about using Campanella on the page the user is
//! looking at. It gets the manual, a summary of the page (teachers as codes) and the last
//! messages; it answers in Markdown and may propose actions from a closed list, which the
//! interface shows as buttons: nothing happens until the user clicks.
use orario_core::describe;
use orario_core::eval::{Report, Severity};
use orario_core::model::{Problem, Timetable};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::ai::{self, Chapter, Pseudonyms};

const SYSTEM: &str = "Sei l'assistente di Campanella, un programma con cui il referente dell'orario di una scuola prepara l'orario settimanale dei docenti: inserisce i dati (plessi, docenti, classi, materie), scrive le regole dei docenti, genera le bozze, sceglie l'orario definitivo, lo ritocca e lo stampa. Aiuti a usare il programma partendo dal manuale e dalla pagina che l'utente sta guardando, che ricevi. I docenti sono indicati con codici (D1, D2…): usali così come sono. Se il manuale non lo dice, dillo; non inventare pulsanti o funzioni.

Rispondi in Markdown, breve e pratico (passi numerati se servono, nomi dei pulsanti in grassetto come nel manuale). Puoi proporre azioni in `actions`, che l'utente vedrà come pulsanti e farà solo se le sceglie:
- {\"type\": \"open_chapter\", \"file\": \"04-regole.md\"}: apre un capitolo del manuale;
- {\"type\": \"go\", \"tab\": \"data\" | \"drafts\" | \"final\"}: porta ai dati, alle bozze o all'orario definitivo;
- {\"type\": \"add_rules\", \"teacher\": \"D3\", \"rules\": [...]}: regole per un docente, nel formato del catalogo qui sotto, quando l'utente chiede una regola per un docente;
- {\"type\": \"open_remedies\"}: apre «Risolvi gli avvisi» (solo se ci sono avvisi bloccanti o gravi);
- {\"type\": \"open_compare\"}: apre il confronto tra due bozze (solo se ci sono almeno due bozze).
Al massimo tre azioni, solo se servono davvero. Rispondi solo con JSON secondo lo schema.

Catalogo delle regole:
";

#[derive(Debug, Clone, Deserialize)]
pub struct Message {
    /// "user" or "assistant"
    pub role: String,
    pub text: String,
}

/// What the user is looking at.
#[derive(Debug, Clone, Default, Deserialize)]
pub struct Page {
    /// "data", "drafts", "final"
    #[serde(default)]
    pub view: String,
    pub year: Option<i64>,
    pub draft: Option<i64>,
    pub teacher: Option<String>,
}

fn schema() -> Value {
    json!({
        "type": "object",
        "properties": {
            "answer": { "type": "string" },
            "actions": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "type": { "type": "string", "enum": ["open_chapter", "go", "add_rules", "open_remedies", "open_compare"] },
                        "file": { "type": ["string", "null"] },
                        "tab": { "type": ["string", "null"] },
                        "teacher": { "type": ["string", "null"] },
                        "rules": ai::rules_schema()
                    },
                    "required": ["type"]
                }
            }
        },
        "required": ["answer", "actions"]
    })
}

/// The page in words, names hidden: the year in short, the teacher in view with their rules,
/// the warnings of the timetable in view.
pub fn context(p: &Problem, page: &Page, shown: Option<(&str, &Timetable, &Report)>, drafts: usize, ps: &Pseudonyms) -> String {
    let view = match page.view.as_str() {
        "drafts" => "Bozze",
        "final" => "Orario definitivo",
        _ => "Dati",
    };
    let mut out = vec![format!("Pagina: {view}."), format!("Anno scolastico: {} plessi, {} docenti, {} classi, {} regole dei docenti, {drafts} bozze.", p.sites.len(), p.teachers.len(), p.classes.len(), p.constraints.len())];
    let codes: Vec<String> = p.teachers.iter().map(|t| ps.code(&t.id).to_string()).collect();
    if !codes.is_empty() {
        out.push(format!("Codici dei docenti: {}.", codes.join(", ")));
    }
    if let Some(t) = page.teacher.as_deref().and_then(|id| p.teachers.iter().find(|t| t.id == id)) {
        let rules: Vec<String> = p.constraints.iter().filter(|c| c.rule.teacher() == &t.id).map(|c| format!("- [{}] {}", ai::weight_it(c.weight), describe::rule(p, c).it)).collect();
        out.push(format!("Docente in vista: {}. Le sue regole:\n{}", t.name, if rules.is_empty() { "- nessuna".to_string() } else { rules.join("\n") }));
    }
    if let Some((what, _, report)) = shown {
        let count = |s: Severity| report.violations.iter().filter(|v| v.severity == s).count();
        let mut bad: Vec<_> = report.violations.iter().filter(|v| v.severity >= Severity::Serious).collect();
        bad.sort_by_key(|v| std::cmp::Reverse(v.severity));
        let list: Vec<String> = bad.iter().take(15).map(|v| format!("- {}", v.text.it)).collect();
        out.push(format!("Orario in vista: {what}; avvisi: {} bloccanti, {} gravi, {} lievi.{}", count(Severity::Blocking), count(Severity::Serious), count(Severity::Minor), if list.is_empty() { String::new() } else { format!(" I più gravi:\n{}", list.join("\n")) }));
    }
    ps.hide(&out.join("\n"))
}

/// The conversation as sent (names hidden): the page, then the last messages.
pub fn conversation(context: &str, messages: &[Message], ps: &Pseudonyms) -> String {
    let last = &messages[messages.len().saturating_sub(10)..];
    let lines: Vec<String> = last.iter().map(|m| format!("{}: {}", if m.role == "assistant" { "Assistente" } else { "Utente" }, ps.hide(m.text.trim()))).collect();
    format!("La pagina:\n{context}\n\nLa conversazione:\n{}", lines.join("\n\n"))
}

pub fn body(chapters: &[Chapter], sent: &str, lang: &str, model: &str) -> Value {
    let manual: Vec<String> = chapters
        .iter()
        .map(|c| {
            let text: Vec<&str> = c.text.lines().filter(|l| !l.trim_start().starts_with("![")).collect();
            format!("=== {} ===\n{}", c.file, text.join("\n"))
        })
        .collect();
    let lang = if lang == "en" { "Write the answer in English." } else { "Scrivi la risposta in italiano." };
    ai::request(model, &format!("{SYSTEM}{}\n\n{lang}", ai::CATALOGUE), &format!("Manuale:\n\n{}\n\n{sent}", manual.join("\n\n")), "assistente", schema())
}

/// The answer with names back, and the actions that hold up: a chapter that exists, a known
/// page, rules of the catalogue for a known teacher, remedies and comparison when they apply.
/// The others are dropped and said.
pub fn answer(p: &Problem, ps: &Pseudonyms, chapters: &[Chapter], has_warnings: bool, drafts: usize, a: &Value) -> crate::error::Result<Value> {
    let mut actions = Vec::new();
    let mut dropped = Vec::new();
    for x in a.get("actions").and_then(Value::as_array).cloned().unwrap_or_default().into_iter().take(3) {
        let kind = x["type"].as_str().unwrap_or_default();
        match kind {
            "open_chapter" => match x["file"].as_str().filter(|f| chapters.iter().any(|c| c.file == *f)) {
                Some(f) => actions.push(json!({ "type": kind, "file": f, "title": chapters.iter().find(|c| c.file == f).and_then(|c| c.text.lines().find(|l| l.starts_with("# "))).map(|l| l[2..].trim()).unwrap_or(f) })),
                None => dropped.push(format!("capitolo «{}» inesistente", x["file"].as_str().unwrap_or("?"))),
            },
            "go" => match x["tab"].as_str().filter(|t| ["data", "drafts", "final"].contains(t)) {
                Some(t) => actions.push(json!({ "type": kind, "tab": t })),
                None => dropped.push("pagina sconosciuta".into()),
            },
            "add_rules" => {
                let code = x["teacher"].as_str().unwrap_or_default();
                match ps.teacher(code) {
                    Some(id) => {
                        let one = ai::propose(p, id, "", &x)?;
                        let rules = one["rules"].as_array().cloned().unwrap_or_default();
                        if let Some(u) = one["unsupported"].as_str().filter(|u| !u.is_empty()) {
                            dropped.push(u.to_string());
                        }
                        if !rules.is_empty() {
                            let name = p.teachers.iter().find(|t| t.id == id).map_or(id.to_string(), |t| t.name.clone());
                            actions.push(json!({ "type": kind, "teacher": id, "name": name, "rules": rules }));
                        }
                    }
                    None => dropped.push(format!("docente «{code}» sconosciuto")),
                }
            }
            "open_remedies" if has_warnings => actions.push(json!({ "type": kind })),
            "open_compare" if drafts >= 2 => actions.push(json!({ "type": kind })),
            "open_remedies" | "open_compare" => {}
            other => dropped.push(format!("azione «{other}» sconosciuta")),
        }
    }
    Ok(json!({ "answer": ps.restore(a["answer"].as_str().unwrap_or_default().trim()), "actions": actions, "dropped": dropped }))
}
