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
use orario_core::generate::generate_with;
use orario_core::grid::Grid;
use orario_core::lin::Engine;
use orario_core::model::{Problem, Timetable};
use orario_core::sample;
use serde::Deserialize;
use serde_json::{Value, json};

use crate::err;
use crate::error::Result;
use crate::store::Store;

/// Where the solver is. Without `sat_runner` the drafts come from Pumpkin (slower, worse).
#[derive(Debug, Clone)]
pub struct Config {
    pub sat_runner: Option<PathBuf>,
    pub work_dir: PathBuf,
    pub version: String,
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
        App { config, school: Arc::new(Mutex::new(None)), job: Arc::new(Mutex::new(Job::default())), cancel: Arc::new(AtomicBool::new(false)) }
    }

    pub fn engine_name(&self) -> &'static str {
        if self.config.sat_runner.as_ref().is_some_and(|p| p.is_file()) { "cp-sat" } else { "pumpkin" }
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
                let with_sample: bool = arg::<Option<bool>>(args, "sample")?.unwrap_or(false);
                if name.trim().is_empty() {
                    return Err(err!("manca il nome dell'istituto", "the institute needs a name"));
                }
                let s = Store::create(&path, &name)?;
                if with_sample {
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
                    s.set_final(d.year, Some(&d.timetable), Some(d.id))
                })?;
                self.school_summary()
            }
            "final_clear" => {
                let year: i64 = arg(args, "year")?;
                self.with(|s| s.set_final(year, None, None))?;
                self.school_summary()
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

    fn generate_start(&self, args: &Value) -> Result<Value> {
        let year: i64 = arg(args, "year")?;
        let count: usize = arg::<Option<usize>>(args, "count")?.unwrap_or(3).clamp(1, 10);
        let seconds: u64 = arg::<Option<u64>>(args, "seconds")?.unwrap_or(30).clamp(1, 600);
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
            // Pinned lessons of the final timetable stay where they are.
            let base = base.filter(|t| t.placements.iter().any(|p| p.pinned));
            let drafts = generate_with(&problem, engine.as_ref(), count, Duration::from_secs(seconds), base.as_ref(), &mut |done| {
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
