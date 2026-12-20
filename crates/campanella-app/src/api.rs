//! Every command of the interface, by name, with JSON in and out: the Tauri app and the server
//! of the use-case tests (`campanella-e2e`) call the same `App::call`.
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use orario_core::describe;
use orario_core::engines::cpsat::CpSat;
use orario_core::engines::pumpkin::Pumpkin;
use orario_core::eval::{Report, Severity, assignment_from, evaluate};
use orario_core::model::{ActivityKind, Placement, Slot, Teacher};
use orario_core::generate::{Keep, generate_with};
use orario_core::grid::Grid;
use orario_core::lin::Engine;
use orario_core::model::{Problem, Timetable};
use orario_core::sample;
use serde::Deserialize;
use serde_json::{Value, json};

use crate::ai::{self, Secrets};
use crate::backup;
use crate::remedies;
use crate::err;
use crate::error::Result;
use crate::store::Store;

/// The demo institute (two secondaria sites), as a backup: see examples/demo-backup.rs.
pub const DEMO: &str = include_str!("../../../demo/demo-secondaria.cmpn-backup");

/// Where the solver is (without `sat_runner` the drafts come from Pumpkin: slower, worse), and
/// where the OpenRouter key is kept.
#[derive(Clone)]
pub struct Config {
    pub sat_runner: Option<PathBuf>,
    pub work_dir: PathBuf,
    pub version: String,
    pub secrets: Arc<dyn Secrets>,
    /// OpenRouter's API (a local server in the use-case tests).
    pub ai_url: String,
    /// The agents' programs, fixed (tests); `None`: looked for on the computer.
    pub agents: Option<Vec<(String, PathBuf)>>,
}

impl Config {
    /// The key in memory only (tests); the app passes the keychain.
    pub fn new(sat_runner: Option<PathBuf>, work_dir: PathBuf, version: &str) -> Config {
        Config { sat_runner, work_dir, version: version.into(), secrets: Arc::new(ai::MemorySecrets::default()), ai_url: ai::DEFAULT_URL.into(), agents: None }
    }
}

/// The generation running in the background (one at a time).
#[derive(Debug, Default, Clone, serde::Serialize)]
pub struct Job {
    pub running: bool,
    pub year: Option<i64>,
    pub done: usize,
    pub count: usize,
    /// Seconds of solver time per draft.
    pub seconds: u64,
    #[serde(rename = "elapsedMs")]
    pub elapsed_ms: u128,
    pub cancelled: bool,
    pub error: Option<crate::error::Error>,
    /// Drafts saved by the last run.
    pub made: usize,
    #[serde(skip)]
    started: Option<Instant>,
}

pub struct App {
    pub config: Config,
    school: Arc<Mutex<Option<Store>>>,
    job: Arc<Mutex<Job>>,
    cancel: Arc<AtomicBool>,
    remedies: Arc<Mutex<RemedyJob>>,
}

/// The search for remedies running in the background (one at a time, not with a generation).
#[derive(Debug, Default, Clone)]
pub struct RemedyJob {
    pub running: bool,
    pub year: Option<i64>,
    /// Tries done, of `total`.
    pub done: usize,
    pub total: usize,
    pub cancelled: bool,
    pub error: Option<crate::error::Error>,
    /// The tries that help, best first.
    pub found: Vec<remedies::Remedy>,
}

fn arg<T: for<'de> Deserialize<'de>>(args: &Value, name: &str) -> Result<T> {
    serde_json::from_value(args.get(name).cloned().unwrap_or(Value::Null)).map_err(|e| err!("argomento «{}» non valido: {}", "invalid argument “{}”: {}", name, e))
}

fn report_of(problem: &Problem, t: &Timetable) -> Report {
    let grid = Grid::new(problem);
    evaluate(&grid, &assignment_from(&grid, t))
}

fn counts(r: &Report) -> Value {
    json!({ "blocking": r.count(Severity::Blocking), "serious": r.count(Severity::Serious), "minor": r.count(Severity::Minor), "score": r.score })
}

impl App {
    pub fn new(config: Config) -> App {
        App { config, school: Arc::new(Mutex::new(None)), job: Arc::new(Mutex::new(Job::default())), cancel: Arc::new(AtomicBool::new(false)), remedies: Arc::new(Mutex::new(RemedyJob::default())) }
    }

    pub fn engine_name(&self) -> &'static str {
        if self.config.sat_runner.as_ref().is_some_and(|p| p.is_file()) { "cp-sat" } else { "pumpkin" }
    }

    /// Two drafts of one year compared, with the year's data.
    fn compare(&self, a: i64, b: i64) -> Result<(Problem, crate::compare::Comparison)> {
        self.with(|s| {
            let (da, db) = (s.draft(a)?, s.draft(b)?);
            if da.year != db.year {
                return Err(err!("le bozze sono di anni diversi", "the drafts are of different years"));
            }
            let problem = s.year(da.year)?.1;
            let c = crate::compare::compare(&problem, &da.timetable, &db.timetable);
            Ok((problem, c))
        })
    }

    /// Who answers the AI requests: `engine` ("openrouter", the default, or an agent's id) and,
    /// for OpenRouter, `model`. The key is checked only when a request leaves.
    fn ai_engine(&self, args: &Value) -> Result<ai::Engine> {
        let engine: Option<String> = arg(args, "engine")?;
        match engine.as_deref().unwrap_or("openrouter") {
            "openrouter" => {
                let model = ai::model(arg::<Option<String>>(args, "model")?.as_deref())?;
                let key = self.config.secrets.get()?.filter(|k| !k.trim().is_empty());
                Ok(ai::Engine::OpenRouter { url: self.config.ai_url.clone(), key, model })
            }
            id => {
                let kind = crate::agents::Kind::from_id(id).ok_or_else(|| err!("motore AI sconosciuto: {}", "unknown AI engine: {}", id))?;
                let path = crate::agents::find(kind, self.config.agents.as_deref()).ok_or_else(|| err!("{} non è installato su questo computer", "{} is not installed on this computer", kind.name()))?;
                Ok(ai::Engine::Agent { kind, path })
            }
        }
    }

    fn workers() -> u32 {
        std::thread::available_parallelism().map_or(4, |n| n.get() as u32)
    }

    /// Runs `f` on the open institute.
    fn with<T>(&self, f: impl FnOnce(&Store) -> Result<T>) -> Result<T> {
        let guard = self.school.lock().unwrap();
        let s = guard.as_ref().ok_or_else(|| err!("nessun istituto aperto", "no institute is open"))?;
        f(s)
    }

    fn school_summary(&self) -> Result<Value> {
        let guard = self.school.lock().unwrap();
        let Some(s) = guard.as_ref() else { return Ok(Value::Null) };
        Ok(json!({ "path": s.path, "name": s.name()?, "years": s.years()? }))
    }

    fn busy(&self) -> Result<()> {
        if self.job.lock().unwrap().running {
            return Err(err!("aspetta la fine della generazione (o fermala)", "wait for the generation to finish (or stop it)"));
        }
        Ok(())
    }

    pub fn call(&self, cmd: &str, args: &Value) -> Result<Value> {
        match cmd {
            "info" => Ok(json!({ "version": self.config.version, "engine": self.engine_name(), "workers": Self::workers() })),
            // Runs the solver on a tiny model (the app's start-up check in CI, and diagnosis).
            "engine_check" => {
                let check = match (&self.config.sat_runner, self.engine_name()) {
                    (Some(r), "cp-sat") => CpSat::new(r.clone(), 1, self.config.work_dir.clone()).check(),
                    _ => Ok(()),
                };
                Ok(json!({ "engine": self.engine_name(), "ok": check.is_ok(), "error": check.err() }))
            }

            // ---------- institute ----------
            "school" => self.school_summary(),
            "school_new" => {
                self.busy()?;
                let path: PathBuf = arg(args, "path")?;
                let name: String = arg(args, "name")?;
                // `sample`: true or "comprensivo" (three levels), "demo" (two secondaria sites).
                let kind = match args.get("sample") {
                    Some(Value::Bool(true)) => "comprensivo",
                    Some(Value::String(k)) => k.as_str(),
                    _ => "",
                };
                if name.trim().is_empty() {
                    return Err(err!("manca il nome dell'istituto", "the institute needs a name"));
                }
                let s = if kind == "demo" {
                    // The demo with its drafts and final timetable ready (demo/, made with CP-SAT).
                    if path.exists() {
                        return Err(err!("il file {} esiste già", "the file {} already exists", path.display()));
                    }
                    let mut b = backup::parse(DEMO)?;
                    b.name = name.trim().to_string();
                    backup::restore(&b, &path)?
                } else {
                    Store::create(&path, &name)?
                };
                if kind == "comprensivo" {
                    s.add_year(sample::YEAR, &sample::comprensivo())?;
                }
                *self.school.lock().unwrap() = Some(s);
                self.school_summary()
            }
            "school_open" => {
                self.busy()?;
                let path: PathBuf = arg(args, "path")?;
                let s = Store::open(&path)?;
                *self.school.lock().unwrap() = Some(s);
                self.school_summary()
            }
            "school_close" => {
                self.busy()?;
                *self.school.lock().unwrap() = None;
                Ok(Value::Null)
            }
            "school_rename" => {
                let name: String = arg(args, "name")?;
                if name.trim().is_empty() {
                    return Err(err!("manca il nome dell'istituto", "the institute needs a name"));
                }
                self.with(|s| s.rename(&name))?;
                self.school_summary()
            }

            // ---------- school years ----------
            "year_new" => {
                let name: String = arg(args, "name")?;
                let copy: Option<i64> = arg(args, "copyFrom")?;
                let id = self.with(|s| {
                    let problem = match copy {
                        Some(from) => s.year(from)?.1,
                        None => Problem::default(),
                    };
                    s.add_year(&name, &problem)
                })?;
                Ok(json!({ "id": id, "school": self.school_summary()? }))
            }
            "year_rename" => {
                let (id, name): (i64, String) = (arg(args, "id")?, arg(args, "name")?);
                self.with(|s| s.rename_year(id, &name))?;
                self.school_summary()
            }
            "year_delete" => {
                self.busy()?;
                let id: i64 = arg(args, "id")?;
                self.with(|s| s.delete_year(id))?;
                self.school_summary()
            }
            "year" => {
                let id: i64 = arg(args, "id")?;
                let (name, problem, fin, fin_draft) = self.with(|s| s.year(id))?;
                let grid = Grid::new(&problem);
                let rules: Vec<Value> = problem.constraints.iter().map(|c| json!({ "id": c.id, "weight": c.weight, "text": describe::rule(&problem, c), "note": c.note })).collect();
                let lessons = grid.lessons.len();
                let hours: usize = problem.activities.iter().map(|a| a.lessons.iter().map(|&l| l as usize).sum::<usize>()).sum();
                let fin = fin.map(|t| {
                    let r = report_of(&problem, &t);
                    json!({ "timetable": t, "report": r, "counts": counts(&r), "draft": fin_draft })
                });
                Ok(json!({ "id": id, "name": name, "problem": problem, "issues": grid.issues, "rules": rules, "lessons": lessons, "hours": hours, "final": fin }))
            }
            "year_save" => {
                self.busy()?;
                let id: i64 = arg(args, "id")?;
                let problem: Problem = arg(args, "problem")?;
                self.with(|s| s.save_problem(id, &problem))?;
                Ok(Value::Null)
            }

            // ---------- drafts ----------
            "generate_start" => self.generate_start(args),
            "generate_status" => {
                let mut j = self.job.lock().unwrap().clone();
                if let (true, Some(t)) = (j.running, j.started) {
                    j.elapsed_ms = t.elapsed().as_millis();
                }
                Ok(serde_json::to_value(j)?)
            }
            "remedies_start" => self.remedies_start(args),
            "remedies_status" => {
                let j = self.remedies.lock().unwrap();
                Ok(json!({ "running": j.running, "year": j.year, "done": j.done, "total": j.total, "cancelled": j.cancelled, "error": j.error, "found": j.found }))
            }
            "remedies_cancel" => {
                self.cancel.store(true, Ordering::Relaxed);
                Ok(Value::Null)
            }
            // A remedy found: its rule one step lighter in the data, its timetable a new draft.
            "remedies_apply" => {
                let year: i64 = arg(args, "year")?;
                let index: usize = arg(args, "index")?;
                let r = {
                    let j = self.remedies.lock().unwrap();
                    if j.running || j.year != Some(year) {
                        return Err(err!("rimedio non trovato: cercali di nuovo", "remedy not found: search again"));
                    }
                    j.found.get(index).cloned().ok_or_else(|| err!("rimedio non trovato: cercali di nuovo", "remedy not found: search again"))?
                };
                let engine = self.engine_name();
                let id = self.with(|s| {
                    if let (Some(c), Some(to)) = (&r.constraint, r.to) {
                        let mut problem = s.year(year)?.1;
                        for x in problem.constraints.iter_mut().filter(|x| &x.id == c) {
                            x.weight = to;
                        }
                        s.save_problem(year, &problem)?;
                    }
                    s.add_draft(year, engine, 0, 0, &r.timetable)
                })?;
                self.remedies.lock().unwrap().found.clear();
                Ok(json!({ "draft": id }))
            }
            "generate_cancel" => {
                self.cancel.store(true, Ordering::Relaxed);
                Ok(Value::Null)
            }
            "drafts" => {
                let year: i64 = arg(args, "year")?;
                self.with(|s| {
                    let problem = s.year(year)?.1;
                    let mut out: Vec<(i64, Value)> = s
                        .drafts(year)?
                        .into_iter()
                        .map(|d| {
                            let r = report_of(&problem, &d.timetable);
                            (r.score, json!({ "id": d.id, "created": d.created, "engine": d.engine, "seed": d.seed, "millis": d.millis, "counts": counts(&r) }))
                        })
                        .collect();
                    out.sort_by_key(|(score, v)| (*score, v["id"].as_i64()));
                    Ok(Value::Array(out.into_iter().map(|(_, v)| v).collect()))
                })
            }
            "draft" => {
                let id: i64 = arg(args, "id")?;
                self.with(|s| {
                    let d = s.draft(id)?;
                    let problem = s.year(d.year)?.1;
                    let r = report_of(&problem, &d.timetable);
                    Ok(json!({ "id": d.id, "year": d.year, "created": d.created, "engine": d.engine, "timetable": d.timetable, "report": r, "counts": counts(&r) }))
                })
            }
            "draft_delete" => {
                let id: i64 = arg(args, "id")?;
                self.with(|s| s.delete_draft(id))?;
                Ok(Value::Null)
            }
            "draft_choose" => {
                let id: i64 = arg(args, "id")?;
                self.with(|s| {
                    let d = s.draft(id)?;
                    let (_, problem, fin, fin_draft) = s.year(d.year)?;
                    // The final timetable it replaces stays in the history.
                    if let Some(fin) = fin
                        && fin_draft != Some(d.id)
                    {
                        s.add_version(d.year, "Orario definitivo sostituito da una nuova bozza", &problem, &fin, None)?;
                    }
                    s.set_final(d.year, Some(&d.timetable), Some(d.id))
                })?;
                self.school_summary()
            }
            "final_clear" => {
                let year: i64 = arg(args, "year")?;
                self.with(|s| s.set_final(year, None, None))?;
                self.school_summary()
            }


            // ---------- backup ----------
            "backup_export" => {
                let path: PathBuf = arg(args, "path")?;
                let b = self.with(|s| backup::export(s, &self.config.version))?;
                backup::write(&b, &path)?;
                Ok(json!(path))
            }
            // What a backup holds, to confirm before restoring it.
            "backup_read" => {
                let path: PathBuf = arg(args, "path")?;
                let b = backup::read(&path)?;
                let years: Vec<Value> = b.years.iter().map(|y| json!({ "name": y.name, "drafts": y.drafts.len(), "hasFinal": y.fin.is_some(), "versions": y.versions.len() })).collect();
                Ok(json!({ "name": b.name, "created": b.created, "app": b.app, "years": years }))
            }
            "backup_restore" => {
                self.busy()?;
                let from: PathBuf = arg(args, "backup")?;
                let to: PathBuf = arg(args, "path")?;
                let b = backup::read(&from)?;
                {
                    // The open institute may be the file being replaced.
                    let mut guard = self.school.lock().unwrap();
                    if guard.as_ref().is_some_and(|s| same_file(&s.path, &to)) {
                        *guard = None;
                    }
                }
                let s = backup::restore(&b, &to)?;
                *self.school.lock().unwrap() = Some(s);
                self.school_summary()
            }

            // ---------- the final timetable by hand ----------
            // Warnings of a timetable being edited (not saved).
            "evaluate" => {
                let year: i64 = arg(args, "year")?;
                let t: Timetable = arg(args, "timetable")?;
                let problem = self.with(|s| Ok(s.year(year)?.1))?;
                let r = report_of(&problem, &t);
                Ok(json!({ "report": r, "counts": counts(&r) }))
            }
            // Where one lesson can go, and what the timetable would look like there.
            "moves" => {
                let year: i64 = arg(args, "year")?;
                let t: Timetable = arg(args, "timetable")?;
                let (activity, index): (String, u8) = (arg(args, "activity")?, arg(args, "index")?);
                let problem = self.with(|s| Ok(s.year(year)?.1))?;
                moves(&problem, &t, &activity, index)
            }
            "final_save" => {
                self.busy()?;
                let year: i64 = arg(args, "year")?;
                let t: Timetable = arg(args, "timetable")?;
                self.with(|s| {
                    let draft = s.year(year)?.3;
                    s.set_final(year, Some(&t), draft)
                })?;
                Ok(Value::Null)
            }

            // ---------- versions of the final timetable ----------
            "versions" => {
                let year: i64 = arg(args, "year")?;
                self.with(|s| {
                    Ok(Value::Array(
                        s.versions(year)?
                            .into_iter()
                            .map(|v| {
                                let r = report_of(&v.problem, &v.timetable);
                                json!({ "id": v.id, "created": v.created, "note": v.note, "counts": counts(&r) })
                            })
                            .collect(),
                    ))
                })
            }
            "version" => {
                let id: i64 = arg(args, "id")?;
                self.with(|s| {
                    let v = s.version(id)?;
                    let r = report_of(&v.problem, &v.timetable);
                    Ok(json!({ "id": v.id, "year": v.year, "created": v.created, "note": v.note, "problem": v.problem, "timetable": v.timetable, "report": r, "counts": counts(&r) }))
                })
            }
            "version_save" => {
                let year: i64 = arg(args, "year")?;
                let note: String = arg(args, "note")?;
                self.with(|s| {
                    let (_, problem, fin, _) = s.year(year)?;
                    let fin = fin.ok_or_else(|| err!("non c'è un orario definitivo da conservare", "there is no final timetable to keep"))?;
                    s.add_version(year, &note, &problem, &fin, None)
                })?;
                self.school_summary()
            }
            "version_delete" => {
                let id: i64 = arg(args, "id")?;
                self.with(|s| s.delete_version(id))?;
                self.school_summary()
            }
            // An earlier version becomes the final timetable again (data included); the current
            // one is kept as a version first.
            "version_restore" => {
                self.busy()?;
                let id: i64 = arg(args, "id")?;
                self.with(|s| {
                    let v = s.version(id)?;
                    let (_, problem, fin, _) = s.year(v.year)?;
                    if let Some(fin) = fin {
                        s.add_version(v.year, &format!("Prima di tornare alla versione del {}", v.created), &problem, &fin, None)?;
                    }
                    s.save_problem(v.year, &v.problem)?;
                    s.set_final(v.year, Some(&v.timetable), None)
                })?;
                self.school_summary()
            }
            // A teacher replaced by another from a date (leave, transfer): same lessons, same
            // timetable. The timetable before the change stays as a version.
            "substitute" => {
                self.busy()?;
                let year: i64 = arg(args, "year")?;
                let old: String = arg(args, "teacher")?;
                let name: String = arg(args, "name")?;
                let from: String = arg(args, "from")?;
                let keep_rules: bool = arg::<Option<bool>>(args, "keepRules")?.unwrap_or(false);
                let name = name.trim().to_string();
                if name.is_empty() {
                    return Err(err!("manca il nome di chi sostituisce", "the substitute needs a name"));
                }
                let id = self.with(|s| {
                    let (_, mut problem, fin, _) = s.year(year)?;
                    let before = problem.teachers.iter().find(|t| t.id == old).cloned().ok_or_else(|| err!("docente non trovato", "teacher not found"))?;
                    if let Some(fin) = &fin {
                        let note = format!("Prima della sostituzione di {} con {name} (dal {from})", before.name);
                        s.add_version(year, &note, &problem, fin, None)?;
                    }
                    let id = new_id(&name, problem.teachers.iter().map(|t| t.id.as_str()));
                    let note = format!("Sostituisce {} dal {from}", before.name);
                    let at = problem.teachers.iter().position(|t| t.id == old).unwrap();
                    problem.teachers[at] = Teacher { id: id.clone(), name: name.clone(), hours: before.hours, note };
                    for a in &mut problem.activities {
                        for t in &mut a.teachers {
                            if *t == old {
                                *t = id.clone();
                            }
                        }
                    }
                    if keep_rules {
                        for c in &mut problem.constraints {
                            if *c.rule.teacher() == old {
                                *c.rule.teacher_mut() = id.clone();
                            }
                        }
                    } else {
                        problem.constraints.retain(|c| *c.rule.teacher() != old);
                    }
                    s.save_problem(year, &problem)?;
                    Ok(id)
                })?;
                Ok(json!({ "teacher": id, "school": self.school_summary()? }))
            }

            // ---------- AI ----------
            "ai_status" => {
                let key = self.config.secrets.get()?;
                let models: Vec<Value> = ai::MODELS.iter().map(|(id, name)| json!({ "id": id, "name": name })).collect();
                Ok(json!({ "configured": key.is_some_and(|k| !k.trim().is_empty()), "model": ai::MODEL, "models": models }))
            }
            // The agents installed on the computer (Claude Code, Codex, Antigravity CLI).
            "ai_agents" => Ok(json!(crate::agents::list(self.config.agents.as_deref()))),
            // «Prova» in Settings: the smallest request to the chosen engine.
            "ai_test" => {
                let engine = self.ai_engine(args)?;
                let answer = engine.complete(&ai::test_body(engine.model()))?;
                Ok(json!({ "ok": answer.get("ok").is_some(), "model": engine.label() }))
            }
            "ai_key_set" => {
                let key: Option<String> = arg(args, "key")?;
                let key = key.map(|k| k.trim().to_string()).filter(|k| !k.is_empty());
                self.config.secrets.set(key.as_deref())?;
                Ok(Value::Null)
            }
            // A wish in plain words → proposed rules for one teacher (nothing is saved).
            "ai_rules" => {
                let year: i64 = arg(args, "year")?;
                let teacher: String = arg(args, "teacher")?;
                let text: String = arg(args, "text")?;
                let engine = self.ai_engine(args)?;
                let model = engine.model().to_string();
                if text.trim().is_empty() {
                    return Err(err!("scrivi la richiesta del docente", "write the teacher's request"));
                }
                let problem = self.with(|s| Ok(s.year(year)?.1))?;
                if !problem.teachers.iter().any(|t| t.id == teacher) {
                    return Err(err!("docente non trovato", "teacher not found"));
                }
                let sent = ai::anonymize(&text, &problem, &teacher);
                let answer = engine.complete(&ai::body(&problem, &teacher, &sent, &model))?;
                let mut out = ai::propose(&problem, &teacher, &text, &answer)?;
                out["sent"] = json!(sent);
                out["model"] = json!(engine.label());
                Ok(out)
            }
            // The requests of many teachers at once (a form's answers, emails…) → proposed rules,
            // by teacher. Names leave as codes (D1, D2…) and come back here.
            "ai_rules_batch" => {
                let year: i64 = arg(args, "year")?;
                let text: String = arg(args, "text")?;
                let engine = self.ai_engine(args)?;
                let model = engine.model().to_string();
                if text.trim().is_empty() {
                    return Err(err!("incolla le richieste dei docenti", "paste the teachers' requests"));
                }
                let problem = self.with(|s| Ok(s.year(year)?.1))?;
                let ps = ai::Pseudonyms::new(&problem);
                let sent = ps.hide(&text);
                let answer = engine.complete(&ai::batch_body(&problem, &ps, &sent, &model))?;
                let mut out = ai::propose_batch(&problem, &ps, &answer)?;
                out["sent"] = json!(sent);
                out["model"] = json!(engine.label());
                Ok(out)
            }

            // The warnings of the final timetable (or a draft) explained in plain words, with the
            // remedies already found; names leave as codes.
            "ai_explain" => {
                let year: i64 = arg(args, "year")?;
                let draft: Option<i64> = arg(args, "draft")?;
                let lang: String = arg::<Option<String>>(args, "lang")?.unwrap_or_else(|| "it".into());
                let engine = self.ai_engine(args)?;
                let model = engine.model().to_string();
                let (problem, timetable) = self.with(|s| {
                    let (_, p, fin, _) = s.year(year)?;
                    let t = match draft {
                        Some(id) => Some(s.draft(id)?.timetable),
                        None => fin,
                    };
                    Ok((p, t))
                })?;
                let timetable = timetable.ok_or_else(|| err!("non c'è un orario definitivo", "there is no final timetable"))?;
                let report = report_of(&problem, &timetable);
                let found = {
                    let j = self.remedies.lock().unwrap();
                    if j.year == Some(year) && !j.running { j.found.clone() } else { Vec::new() }
                };
                let ps = ai::Pseudonyms::new(&problem);
                let sent = ai::explain_message(&problem, &report, &found, &ps);
                let answer = engine.complete(&ai::explain_body(&sent, &lang, &model))?;
                let mut out = ai::explain_answer(&ps, &answer);
                out["sent"] = json!(sent);
                out["model"] = json!(engine.label());
                Ok(out)
            }

            // Two drafts side by side (no AI).
            "drafts_compare" => {
                let (a, b): (i64, i64) = (arg(args, "a")?, arg(args, "b")?);
                let c = self.compare(a, b)?;
                Ok(serde_json::to_value(c.1)?)
            }
            // The comparison summed up in words by the AI; names leave as codes.
            "ai_compare" => {
                let (a, b): (i64, i64) = (arg(args, "a")?, arg(args, "b")?);
                let lang: String = arg::<Option<String>>(args, "lang")?.unwrap_or_else(|| "it".into());
                let engine = self.ai_engine(args)?;
                let model = engine.model().to_string();
                let (problem, c) = self.compare(a, b)?;
                let ps = ai::Pseudonyms::new(&problem);
                let sent = ai::compare_message(&c, &ps);
                let answer = engine.complete(&ai::compare_body(&sent, &lang, &model))?;
                let mut out = ai::compare_answer(&ps, &answer);
                out["sent"] = json!(sent);
                out["model"] = json!(engine.label());
                Ok(out)
            }

            // The «Assistente» column: the manual, the page in view (names hidden) and the last
            // messages; actions only proposed.
            "ai_chat" => {
                let messages: Vec<crate::assistant::Message> = arg(args, "messages")?;
                let page: crate::assistant::Page = arg::<Option<crate::assistant::Page>>(args, "page")?.unwrap_or_default();
                let chapters: Vec<ai::Chapter> = arg(args, "chapters")?;
                let lang: String = arg::<Option<String>>(args, "lang")?.unwrap_or_else(|| "it".into());
                if messages.last().is_none_or(|m| m.text.trim().is_empty()) {
                    return Err(err!("scrivi la domanda", "write the question"));
                }
                let engine = self.ai_engine(args)?;
                let model = engine.model().to_string();
                // The year in view, with the timetable in view (a draft, or the final one).
                let (problem, shown, drafts) = match page.year {
                    Some(year) => self.with(|s| {
                        let (_, p, fin, _) = s.year(year)?;
                        let drafts = s.drafts(year)?.len();
                        let shown = match (page.view.as_str(), page.draft) {
                            ("drafts", Some(id)) => s.draft(id).ok().map(|d| (format!("bozza {}", s.drafts(year).map(|l| l.iter().position(|x| x.id == id).map_or(0, |i| i + 1)).unwrap_or(0)), d.timetable)),
                            ("final", _) => fin.map(|t| ("orario definitivo".to_string(), t)),
                            _ => None,
                        };
                        Ok((p, shown, drafts))
                    })?,
                    None => (Problem::default(), None, 0),
                };
                let report = shown.as_ref().map(|(_, t)| report_of(&problem, t));
                let ps = ai::Pseudonyms::new(&problem);
                let ctx = crate::assistant::context(&problem, &page, shown.as_ref().zip(report.as_ref()).map(|((w, t), r)| (w.as_str(), t, r)), drafts, &ps);
                let sent = crate::assistant::conversation(&ctx, &messages, &ps);
                let answer = engine.complete(&crate::assistant::body(&chapters, &sent, &lang, &model))?;
                let warnings = report.as_ref().is_some_and(|r| r.violations.iter().any(|v| v.severity >= orario_core::eval::Severity::Serious));
                let mut out = crate::assistant::answer(&problem, &ps, &chapters, warnings, drafts, &answer)?;
                out["sent"] = json!(sent);
                out["model"] = json!(engine.label());
                Ok(out)
            }
            // A question about using the app, answered from the manual (sent by the interface,
            // in its language); nothing about the school leaves.
            "ai_help" => {
                let question: String = arg(args, "question")?;
                let chapters: Vec<ai::Chapter> = arg(args, "chapters")?;
                let lang: String = arg::<Option<String>>(args, "lang")?.unwrap_or_else(|| "it".into());
                let engine = self.ai_engine(args)?;
                let model = engine.model().to_string();
                if question.trim().is_empty() {
                    return Err(err!("scrivi la domanda", "write the question"));
                }
                if chapters.iter().map(|c| c.text.len()).sum::<usize>() > 400_000 {
                    return Err(err!("manuale troppo lungo", "manual too long"));
                }
                let answer = engine.complete(&ai::help_body(question.trim(), &chapters, &lang, &model))?;
                let text = answer.get("answer").and_then(Value::as_str).unwrap_or_default().trim().to_string();
                Ok(json!({ "answer": text, "model": engine.label() }))
            }

            // ---------- printing ----------
            // The page is written to a temporary file; the Tauri app opens it in the browser,
            // which prints it (or saves it as PDF).
            "print" => {
                let name: String = arg(args, "name")?;
                let html: String = arg(args, "html")?;
                let dir = std::env::temp_dir().join("campanella-stampa");
                std::fs::create_dir_all(&dir).map_err(|e| err!("stampa: {}", "printing: {}", e))?;
                let safe: String = name.chars().map(|c| if c.is_alphanumeric() || c == '-' { c } else { '-' }).collect();
                let p = dir.join(format!("{}.html", if safe.is_empty() { "orario".into() } else { safe }));
                let html = html.replacen("</body>", "<script>window.addEventListener('load',()=>setTimeout(()=>window.print(),400))</script></body>", 1);
                std::fs::write(&p, html).map_err(|e| err!("stampa: {}", "printing: {}", e))?;
                Ok(json!(p))
            }

            _ => Err(err!("comando sconosciuto: {}", "unknown command: {}", cmd)),
        }
    }

    /// Starts the search for remedies on the final timetable (or a draft): `seconds` of solver
    /// time for each try (see `remedies.rs`).
    fn remedies_start(&self, args: &Value) -> Result<Value> {
        let year: i64 = arg(args, "year")?;
        let draft: Option<i64> = arg(args, "draft")?;
        let seconds: u64 = arg::<Option<u64>>(args, "seconds")?.unwrap_or(10).clamp(1, 120);
        let (problem, base) = self.with(|s| {
            let (_, p, fin, _) = s.year(year)?;
            let base = match draft {
                Some(id) => Some(s.draft(id)?.timetable),
                None => fin,
            };
            Ok((p, base))
        })?;
        let base = base.ok_or_else(|| err!("non c'è un orario definitivo", "there is no final timetable"))?;
        let before = report_of(&problem, &base);
        if before.count(Severity::Blocking) + before.count(Severity::Serious) == 0 {
            return Err(err!("non ci sono avvisi bloccanti o gravi da risolvere", "there are no blocking or serious warnings to solve"));
        }
        if self.job.lock().unwrap().running {
            return Err(err!("aspetta la fine della generazione", "wait for the generation to end"));
        }
        let tries: Vec<Option<remedies::Candidate>> = std::iter::once(None).chain(remedies::candidates(&problem, &before).into_iter().map(Some)).collect();
        {
            let mut j = self.remedies.lock().unwrap();
            if j.running {
                return Err(err!("c'è già una ricerca in corso", "a search is already running"));
            }
            *j = RemedyJob { running: true, year: Some(year), total: tries.len(), ..RemedyJob::default() };
        }
        self.cancel.store(false, Ordering::Relaxed);
        let (job, cancel, config) = (self.remedies.clone(), self.cancel.clone(), self.config.clone());
        let use_cpsat = self.engine_name() == "cp-sat";
        std::thread::spawn(move || {
            let engine: Box<dyn Engine> = if use_cpsat {
                let mut e = CpSat::new(config.sat_runner.clone().unwrap(), Self::workers(), config.work_dir.clone());
                e.cancel = cancel.clone();
                Box::new(e)
            } else {
                Box::new(Pumpkin { cancel: cancel.clone() })
            };
            let mut found = Vec::new();
            for (i, c) in tries.iter().enumerate() {
                if cancel.load(Ordering::Relaxed) {
                    break;
                }
                if let Some(r) = remedies::try_one(&problem, &base, &before, c.as_ref(), engine.as_ref(), seconds, &mut || !cancel.load(Ordering::Relaxed))
                    && r.helps()
                {
                    found.push(r);
                }
                job.lock().unwrap().done = i + 1;
            }
            // Changing a rule is worth it only if it does better than solving again with the
            // same rules.
            if let Some(same) = found.iter().find(|r| r.constraint.is_none()).map(|r| (r.after.blocking, r.after.serious)) {
                found.retain(|r| r.constraint.is_none() || (r.after.blocking, r.after.serious) < same);
            }
            found.sort_by_key(|r| (r.after.blocking, r.after.serious, r.after.score, r.moved));
            let mut j = job.lock().unwrap();
            j.running = false;
            j.cancelled = cancel.load(Ordering::Relaxed);
            j.found = found;
        });
        Ok(Value::Null)
    }

    fn generate_start(&self, args: &Value) -> Result<Value> {
        let year: i64 = arg(args, "year")?;
        let count: usize = arg::<Option<usize>>(args, "count")?.unwrap_or(3).clamp(1, 10);
        let seconds: u64 = arg::<Option<u64>>(args, "seconds")?.unwrap_or(30).clamp(1, 600);
        // Mid-year: start from the final timetable and change as little as possible.
        let keep: bool = arg::<Option<bool>>(args, "keep")?.unwrap_or(false);
        let (problem, base) = self.with(|s| {
            let (_, p, fin, _) = s.year(year)?;
            Ok((p, fin))
        })?;
        let grid = Grid::new(&problem);
        if grid.lessons.is_empty() {
            return Err(err!("non ci sono lezioni da mettere in orario: inserisci prima docenti, classi e materie", "there are no lessons to schedule: enter teachers, classes and subjects first"));
        }
        if let Some(i) = grid.issues.iter().find(|i| i.blocking) {
            return Err(crate::error::Error { it: format!("dati da correggere prima di generare: {}", i.text.it), en: format!("data to fix before generating: {}", i.text.en) });
        }
        {
            if self.remedies.lock().unwrap().running {
                return Err(err!("aspetta la fine della ricerca dei rimedi", "wait for the search for remedies to end"));
            }
            let mut j = self.job.lock().unwrap();
            if j.running {
                return Err(err!("c'è già una generazione in corso", "a generation is already running"));
            }
            *j = Job { running: true, year: Some(year), count, seconds, started: Some(Instant::now()), ..Job::default() };
        }
        self.cancel.store(false, Ordering::Relaxed);
        let (job, school, cancel, config) = (self.job.clone(), self.school.clone(), self.cancel.clone(), self.config.clone());
        let use_cpsat = self.engine_name() == "cp-sat";
        // A solver that cannot run would give drafts with every lesson unplaced: said at once.
        if use_cpsat
            && let Err(e) = CpSat::new(self.config.sat_runner.clone().unwrap(), 1, self.config.work_dir.clone()).check()
        {
            let mut j = self.job.lock().unwrap();
            j.running = false;
            return Err(err!("il motore di calcolo (CP-SAT) non funziona: {}. Prova a reinstallare l'app.", "the solver (CP-SAT) does not work: {}. Try reinstalling the app.", e));
        }
        std::thread::spawn(move || {
            let engine: Box<dyn Engine> = if use_cpsat {
                let mut e = CpSat::new(config.sat_runner.clone().unwrap(), Self::workers(), config.work_dir.clone());
                e.cancel = cancel.clone();
                Box::new(e)
            } else {
                Box::new(Pumpkin { cancel: cancel.clone() })
            };
            // Lessons pinned in the final timetable stay where they are; with `keep`, the others
            // move as little as possible.
            let keep = base.as_ref().filter(|_| keep).map(|t| Keep { timetable: t });
            let pins = base.as_ref().filter(|t| t.placements.iter().any(|p| p.pinned));
            let drafts = generate_with(&problem, engine.as_ref(), count, Duration::from_secs(seconds), pins, keep.as_ref(), &mut |done| {
                job.lock().unwrap().done = done;
                !cancel.load(Ordering::Relaxed)
            });
            let saved = (|| -> Result<usize> {
                let guard = school.lock().unwrap();
                let s = guard.as_ref().ok_or_else(|| err!("l'istituto è stato chiuso durante la generazione", "the institute was closed during the generation"))?;
                for d in &drafts {
                    s.add_draft(year, &d.engine, d.seed, d.millis, &d.timetable)?;
                }
                Ok(drafts.len())
            })();
            let mut j = job.lock().unwrap();
            j.running = false;
            j.cancelled = cancel.load(Ordering::Relaxed);
            j.elapsed_ms = j.started.map_or(0, |t| t.elapsed().as_millis());
            match saved {
                Ok(n) => j.made = n,
                Err(e) => j.error = Some(e),
            }
        });
        Ok(Value::Null)
    }
}

fn same_file(a: &std::path::Path, b: &std::path::Path) -> bool {
    match (a.canonicalize(), b.canonicalize()) {
        (Ok(x), Ok(y)) => x == y,
        _ => a == b,
    }
}

/// An id from a name, not among `taken`: "Anna Bellandi" → "anna-bellandi" (or "-2", "-3"…).
pub fn new_id<'a>(name: &str, taken: impl Iterator<Item = &'a str>) -> String {
    let taken: Vec<&str> = taken.collect();
    let base: String = name.to_lowercase().chars().map(|c| if c.is_alphanumeric() { c } else { '-' }).collect::<String>().split('-').filter(|w| !w.is_empty()).collect::<Vec<_>>().join("-");
    let base = if base.is_empty() { "x".to_string() } else { base };
    (1..).map(|n| if n == 1 { base.clone() } else { format!("{base}-{n}") }).find(|id| !taken.contains(&id.as_str())).unwrap()
}

/// Every start a lesson can be moved to, with the warnings of the timetable after the move. A
/// main lesson of the same class, as long, already there swaps place with it.
fn moves(problem: &Problem, t: &Timetable, activity: &str, index: u8) -> Result<Value> {
    let grid = Grid::new(problem);
    let li = grid.activity_ix.get(activity).and_then(|&ai| grid.lessons.iter().position(|l| l.activity == ai && l.index == index)).ok_or_else(|| err!("lezione non trovata", "lesson not found"))?;
    let base = assignment_from(&grid, t);
    let lesson = &grid.lessons[li];
    let main = |l: usize| problem.activities[grid.lessons[l].activity].kind == ActivityKind::Main;
    let shares = |l: usize| grid.act_classes[grid.lessons[l].activity].iter().any(|c| grid.act_classes[lesson.activity].contains(c));
    let mut out = Vec::new();
    for &s in &lesson.starts {
        if base[li] == Some(s) {
            continue;
        }
        let mut a = base.clone();
        a[li] = Some(s);
        let mut swap = None;
        if let Some(cur) = base[li]
            && main(li)
            && let Some(lj) = (0..grid.lessons.len()).find(|&lj| lj != li && base[lj] == Some(s) && grid.lessons[lj].len == lesson.len && main(lj) && shares(lj) && grid.lessons[lj].starts.contains(&cur))
        {
            a[lj] = Some(cur);
            let other = &grid.lessons[lj];
            swap = Some(json!({ "activity": problem.activities[other.activity].id, "index": other.index }));
        }
        let r = evaluate(&grid, &a);
        out.push(json!({ "slot": s, "swap": swap, "counts": counts(&r) }));
    }
    Ok(Value::Array(out))
}

/// The timetable with one lesson moved (and pinned), and the one it swaps with.
pub fn apply_move(t: &Timetable, activity: &str, index: u8, slot: Slot, swap: Option<(&str, u8)>) -> Timetable {
    let mut t = t.clone();
    let old = t.placements.iter().find(|p| p.activity == activity && p.index == index).and_then(|p| p.slot);
    let mut set = |a: &str, i: u8, s: Option<Slot>| match t.placements.iter_mut().find(|p| p.activity == a && p.index == i) {
        Some(p) => {
            p.slot = s;
            p.pinned = true;
        }
        None => t.placements.push(Placement { activity: a.into(), index: i, slot: s, pinned: true }),
    };
    set(activity, index, Some(slot));
    if let Some((a, i)) = swap {
        set(a, i, old);
    }
    t
}
