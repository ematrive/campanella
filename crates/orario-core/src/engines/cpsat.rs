//! OR-Tools CP-SAT (Google, Apache-2.0) run as a separate program: the model is written as a
//! text `CpModelProto`, `sat_runner` solves it and writes a text `CpSolverResponse`. No C++
//! linking: the app ships the program next to itself.
use std::fmt::Write as _;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

use crate::lin::{Engine, Model};

pub struct CpSat {
    /// Path of `sat_runner`.
    pub runner: PathBuf,
    /// Search workers (threads).
    pub workers: u32,
    /// Folder for the model and response files.
    pub work_dir: PathBuf,
    /// Set from another thread to stop the search: the program is killed.
    pub cancel: Arc<AtomicBool>,
}

impl CpSat {
    pub fn new(runner: PathBuf, workers: u32, work_dir: PathBuf) -> Self {
        Self { runner, workers, work_dir, cancel: Arc::new(AtomicBool::new(false)) }
    }

    /// Solves a two-variable model: the program runs and answers. Without this, a program that
    /// cannot start looks like a model with no solution.
    pub fn check(&self) -> Result<(), String> {
        std::fs::create_dir_all(&self.work_dir).map_err(|e| e.to_string())?;
        let input = self.work_dir.join("check.pb.txt");
        let output = self.work_dir.join("check-response.txt");
        std::fs::write(&input, "variables { domain: [0, 1] }\nvariables { domain: [0, 1] }\nconstraints { linear { vars: [0, 1] coeffs: [1, 1] domain: [1, 1] } }\n").map_err(|e| e.to_string())?;
        let _ = std::fs::remove_file(&output);
        let mut cmd = Command::new(&self.runner);
        cmd.arg(format!("--input={}", input.display())).arg(format!("--output={}", output.display())).arg("--params=max_time_in_seconds:10 num_workers:1");
        cmd.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::piped());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000);
        }
        let out = cmd.output().map_err(|e| format!("{}: {e}", self.runner.display()))?;
        let response = std::fs::read_to_string(&output).unwrap_or_default();
        if parse_solution(&response).len() == 2 {
            Ok(())
        } else {
            let err = String::from_utf8_lossy(&out.stderr);
            Err(format!("{}: {} {}", self.runner.display(), out.status, err.lines().last().unwrap_or_default()))
        }
    }
}

const BIG: i64 = 1 << 50;

pub fn to_text(model: &Model) -> String {
    let mut s = String::with_capacity(model.constraints.len() * 64);
    for &(lo, hi) in &model.bounds {
        let _ = writeln!(s, "variables {{ domain: [{lo}, {hi}] }}");
    }
    for c in &model.constraints {
        let vars: Vec<String> = c.terms.iter().map(|(_, v)| v.0.to_string()).collect();
        let coeffs: Vec<String> = c.terms.iter().map(|(k, _)| k.to_string()).collect();
        let _ = writeln!(s, "constraints {{ linear {{ vars: [{}] coeffs: [{}] domain: [{}, {}] }} }}", vars.join(", "), coeffs.join(", "), c.lo.unwrap_or(-BIG), c.hi.unwrap_or(BIG));
    }
    let vars: Vec<String> = model.objective.iter().map(|(_, v)| v.0.to_string()).collect();
    let coeffs: Vec<String> = model.objective.iter().map(|(k, _)| k.to_string()).collect();
    let _ = writeln!(s, "objective {{ vars: [{}] coeffs: [{}] }}", vars.join(", "), coeffs.join(", "));
    if !model.hint.is_empty() {
        let vars: Vec<String> = model.hint.iter().map(|(v, _)| v.0.to_string()).collect();
        let values: Vec<String> = model.hint.iter().map(|(_, x)| x.to_string()).collect();
        let _ = writeln!(s, "solution_hint {{ vars: [{}] values: [{}] }}", vars.join(", "), values.join(", "));
    }
    s
}

/// The `solution` values of a text `CpSolverResponse` (empty if none was found).
pub fn parse_solution(text: &str) -> Vec<i64> {
    text.lines().filter_map(|l| l.trim().strip_prefix("solution:")).filter_map(|v| v.trim().parse().ok()).collect()
}

impl Engine for CpSat {
    fn name(&self) -> &'static str {
        "cp-sat"
    }

    fn solve(&self, model: &Model, limit: Duration, seed: u64) -> Option<Vec<i64>> {
        std::fs::create_dir_all(&self.work_dir).ok()?;
        let input = self.work_dir.join(format!("model-{seed}.pb.txt"));
        let output = self.work_dir.join(format!("response-{seed}.txt"));
        std::fs::write(&input, to_text(model)).ok()?;
        let _ = std::fs::remove_file(&output);
        let params = format!("max_time_in_seconds:{} num_workers:{} random_seed:{}", limit.as_secs_f64(), self.workers, seed % 1_000_000);
        let mut cmd = Command::new(&self.runner);
        cmd.arg(format!("--input={}", input.display())).arg(format!("--output={}", output.display())).arg(format!("--params={params}"));
        cmd.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
        #[cfg(windows)]
        {
            // No console window for each draft.
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000);
        }
        let mut child = cmd.spawn().ok()?;
        // Exit codes follow the SAT competition (10 = solution, 20 = none): read the response.
        // Killed when cancelled, or if it overruns its time limit by far.
        let deadline = Instant::now() + limit + Duration::from_secs(30);
        loop {
            if child.try_wait().ok()?.is_some() {
                break;
            }
            if self.cancel.load(Ordering::Relaxed) || Instant::now() > deadline {
                let _ = child.kill();
                let _ = child.wait();
                return None;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        let values = parse_solution(&std::fs::read_to_string(&output).ok()?);
        (values.len() == model.bounds.len()).then_some(values)
    }
}
