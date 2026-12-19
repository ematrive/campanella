//! Generates drafts for the sample school and prints score and warnings.
//! `cargo run --release --example bench -- [secondi] [bozze] [impossibile]`
use std::time::Duration;

use orario_core::engines::cpsat::CpSat;
use orario_core::engines::pumpkin::Pumpkin;
use orario_core::lin::Engine;
use orario_core::eval::Severity;
use orario_core::generate::generate;
use orario_core::grid::Grid;
use orario_core::sample;

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let secs: u64 = args.get(1).and_then(|s| s.parse().ok()).unwrap_or(20);
    let n: usize = args.get(2).and_then(|s| s.parse().ok()).unwrap_or(1);
    let p = if args.iter().any(|a| a == "impossibile") { sample::comprensivo_impossibile() } else { sample::comprensivo() };
    let g = Grid::new(&p);
    println!("lezioni: {}, issues: {}", g.lessons.len(), g.issues.len());
    for i in &g.issues {
        println!("  dato: {}", i.text.it);
    }
    let f = orario_core::formulate::formulate(&g, &Default::default());
    println!("variabili: {}, vincoli: {}", f.model.bounds.len(), f.model.constraints.len());
    let cpsat;
    let pumpkin = Pumpkin::default();
    let engine: &dyn Engine = match std::env::var("SAT_RUNNER") {
        Ok(r) => {
            cpsat = CpSat::new(r.into(), std::env::var("WORKERS").ok().and_then(|w| w.parse().ok()).unwrap_or(8), std::env::temp_dir().join("orario-bench"));
            &cpsat
        }
        Err(_) => &pumpkin,
    };
    let drafts = generate(&p, engine, n, Duration::from_secs(secs), None);
    for (i, a) in drafts.iter().enumerate() {
        for b in &drafts[i + 1..] {
            let same = a.timetable.placements.iter().zip(&b.timetable.placements).filter(|(x, y)| x.slot == y.slot).count();
            println!("bozze {} e {}: {same} lezioni su {} nello stesso posto", a.seed, b.seed, a.timetable.placements.len());
        }
    }
    for d in drafts {
        println!("\n== bozza seed {} [{}] {} ms, punteggio {} (bloccanti {}, gravi {}, lievi {})", d.seed, d.engine, d.millis, d.report.score, d.report.count(Severity::Blocking), d.report.count(Severity::Serious), d.report.count(Severity::Minor));
        for v in d.report.violations.iter().take(25) {
            println!("  [{:?}] {}", v.severity, v.text.it);
        }
    }
}
