//! OR-Tools CP-SAT (Google, Apache-2.0) run as a separate program: the model is written as a
//! text `CpModelProto`, `sat_runner` solves it and writes a text `CpSolverResponse`. No C++
//! linking: the app ships the program (and its libraries) next to itself.
use std::fmt::Write as _;
use std::path::PathBuf;
use std::process::Command;
use std::time::Duration;

use crate::lin::{Engine, Model};

pub struct CpSat {
    /// Path of `sat_runner`.
    pub runner: PathBuf,
    /// Search workers (threads).
    pub workers: u32,
    /// Folder for the model and response files.
    pub work_dir: PathBuf,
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
        // Exit codes follow the SAT competition (10 = solution, 20 = none): read the response.
        Command::new(&self.runner).arg(format!("--input={}", input.display())).arg(format!("--output={}", output.display())).arg(format!("--params={params}")).output().ok()?;
        let values = parse_solution(&std::fs::read_to_string(&output).ok()?);
        (values.len() == model.bounds.len()).then_some(values)
    }
}
