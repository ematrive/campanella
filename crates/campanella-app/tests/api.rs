//! The commands of the interface, through `App::call` as the app and the use-case server use
//! them (engine: Pumpkin, no `sat_runner` needed).
use std::path::Path;
use std::time::{Duration, Instant};

use campanella_app::api::{App, Config};
use serde_json::{Value, json};

fn app(dir: &Path) -> App {
    App::new(Config { sat_runner: None, work_dir: dir.join("work"), version: "0.0.0-test".into() })
}

fn ok(a: &App, cmd: &str, args: Value) -> Value {
    a.call(cmd, &args).unwrap_or_else(|e| panic!("{cmd}: {}", e.it))
}

fn fails(a: &App, cmd: &str, args: Value) -> String {
    a.call(cmd, &args).expect_err(cmd).it
}

/// One site, Monday and Tuesday with three periods, two classes and two teachers: every class
/// and every teacher busy in all six periods.
fn tiny() -> Value {
    let day = json!([{ "start": 480, "end": 540 }, { "start": 540, "end": 600 }, { "start": 600, "end": 660 }]);
    json!({
        "sites": [{ "id": "a", "name": "Plesso A", "level": "secondaria", "days": [day, day] }],
        "teachers": [{ "id": "t1", "name": "Rossi" }, { "id": "t2", "name": "Bianchi" }],
        "classes": [{ "id": "c1", "name": "1A", "site": "a", "open": [] }, { "id": "c2", "name": "1B", "site": "a", "open": [] }],
        "activities": [
            { "id": "x", "subject": "Italiano", "teachers": ["t1"], "classes": ["c1"], "lessons": [1, 1, 1], "spread": false },
            { "id": "y", "subject": "Matematica", "teachers": ["t2"], "classes": ["c1"], "lessons": [1, 1, 1], "spread": false },
            { "id": "z", "subject": "Italiano", "teachers": ["t2"], "classes": ["c2"], "lessons": [1, 1, 1], "spread": false },
            { "id": "w", "subject": "Matematica", "teachers": ["t1"], "classes": ["c2"], "lessons": [1, 1, 1], "spread": false }
        ]
    })
}

fn wait(a: &App) -> Value {
    let started = Instant::now();
    loop {
        let s = ok(a, "generate_status", Value::Null);
        if !s["running"].as_bool().unwrap() {
            return s;
        }
        assert!(started.elapsed() < Duration::from_secs(120), "generation did not end");
        std::thread::sleep(Duration::from_millis(50));
    }
}

#[test]
fn sample_institute() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    assert_eq!(ok(&a, "school", Value::Null), Value::Null);
    let path = dir.path().join("prova.campanella");
    let s = ok(&a, "school_new", json!({ "path": path, "name": "IC Prova", "sample": true }));
    assert_eq!(s["name"], "IC Prova");
    assert_eq!(s["years"][0]["name"], "2026/27");
    let y = ok(&a, "year", json!({ "id": s["years"][0]["id"] }));
    assert_eq!(y["issues"].as_array().unwrap().len(), 0);
    assert!(y["lessons"].as_u64().unwrap() > 300);
    assert!(y["rules"][0]["text"]["it"].as_str().unwrap().contains(':'));
    assert_eq!(y["final"], Value::Null);
    // The same file again: refused.
    assert!(fails(&a, "school_new", json!({ "path": path, "name": "Altro" })).contains("esiste già"));
}

#[test]
fn files_that_are_not_institutes() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    assert!(fails(&a, "school_open", json!({ "path": dir.path().join("nessuno.campanella") })).contains("non esiste"));
    let other = dir.path().join("altro.txt");
    std::fs::write(&other, "ciao").unwrap();
    assert!(fails(&a, "school_open", json!({ "path": other })).contains("non è un archivio"));
    assert!(fails(&a, "year_new", json!({ "name": "2027/28" })).contains("nessun istituto"));
    assert!(fails(&a, "school_new", json!({ "path": dir.path().join("x.campanella"), "name": "  " })).contains("nome"));
    assert!(fails(&a, "boh", Value::Null).contains("sconosciuto"));
}

#[test]
fn years_copy_rename_delete() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    let s = ok(&a, "school_new", json!({ "path": dir.path().join("ic.campanella"), "name": "IC", "sample": true }));
    let first = s["years"][0]["id"].clone();
    let r = ok(&a, "year_new", json!({ "name": "2027/28", "copyFrom": first }));
    let copy = ok(&a, "year", json!({ "id": r["id"] }));
    let orig = ok(&a, "year", json!({ "id": first }));
    assert_eq!(copy["problem"], orig["problem"]);
    // Newest first.
    assert_eq!(r["school"]["years"][0]["name"], "2027/28");
    assert!(fails(&a, "year_new", json!({ "name": "2027/28" })).contains("esiste già"));
    let empty = ok(&a, "year_new", json!({ "name": "2028/29" }));
    assert!(fails(&a, "generate_start", json!({ "year": empty["id"] })).contains("non ci sono lezioni"));
    assert!(fails(&a, "year_rename", json!({ "id": empty["id"], "name": "2027/28" })).contains("esiste già"));
    ok(&a, "year_rename", json!({ "id": empty["id"], "name": "2028/29 bis" }));
    let s = ok(&a, "year_delete", json!({ "id": empty["id"] }));
    assert_eq!(s["years"].as_array().unwrap().len(), 2);
}

#[test]
fn generate_choose_and_reopen() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    let path = dir.path().join("ic.campanella");
    ok(&a, "school_new", json!({ "path": path, "name": "IC" }));
    let year = ok(&a, "year_new", json!({ "name": "2026/27" }))["id"].clone();
    ok(&a, "year_save", json!({ "id": year, "problem": tiny() }));
    ok(&a, "generate_start", json!({ "year": year, "count": 2, "seconds": 5 }));
    let st = wait(&a);
    assert_eq!(st["made"], 2, "{st}");
    assert_eq!(st["error"], Value::Null);
    let drafts = ok(&a, "drafts", json!({ "year": year }));
    let best = &drafts[0];
    assert_eq!(best["counts"]["blocking"], 0, "{drafts}");
    let d = ok(&a, "draft", json!({ "id": best["id"] }));
    assert_eq!(d["timetable"]["placements"].as_array().unwrap().len(), 12);
    let s = ok(&a, "draft_choose", json!({ "id": best["id"] }));
    assert_eq!(s["years"][0]["hasFinal"], true);
    assert_eq!(s["years"][0]["drafts"], 2);

    // Closed and opened again (as after a restart): the final timetable is there.
    ok(&a, "school_close", Value::Null);
    let b = app(dir.path());
    ok(&b, "school_open", json!({ "path": path }));
    let y = ok(&b, "year", json!({ "id": year }));
    assert_eq!(y["final"]["draft"], best["id"]);
    assert_eq!(y["final"]["counts"]["blocking"], 0);
    assert_eq!(y["final"]["timetable"], d["timetable"]);

    // Warnings follow the data: a new mandatory rule the final timetable breaks shows at once.
    let mut p = y["problem"].clone();
    let busy_day = y["final"]["timetable"]["placements"].as_array().unwrap().iter().find(|p| p["activity"] == "y").unwrap()["slot"]["day"].clone();
    p["constraints"].as_array_mut().unwrap().push(json!({ "id": "r2", "weight": "hard", "rule": { "type": "unavailable", "teacher": "t2", "day": busy_day } }));
    ok(&b, "year_save", json!({ "id": year, "problem": p }));
    let y = ok(&b, "year", json!({ "id": year }));
    assert!(y["final"]["counts"]["blocking"].as_u64().unwrap() > 0);
    ok(&b, "final_clear", json!({ "year": year }));
    assert_eq!(ok(&b, "year", json!({ "id": year }))["final"], Value::Null);
    ok(&b, "draft_delete", json!({ "id": best["id"] }));
    assert_eq!(ok(&b, "drafts", json!({ "year": year })).as_array().unwrap().len(), 1);
}

#[test]
fn blocking_data_issues_stop_generation() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    ok(&a, "school_new", json!({ "path": dir.path().join("ic.campanella"), "name": "IC" }));
    let year = ok(&a, "year_new", json!({ "name": "2026/27" }))["id"].clone();
    let mut p = tiny();
    p["activities"][0]["teachers"] = json!(["nessuno"]);
    ok(&a, "year_save", json!({ "id": year, "problem": p }));
    assert!(fails(&a, "generate_start", json!({ "year": year })).contains("dati da correggere"));
}

#[test]
fn print_page() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    let p = ok(&a, "print", json!({ "name": "orario 1A", "html": "<html><body><h1>1A</h1></body></html>" }));
    let text = std::fs::read_to_string(p.as_str().unwrap()).unwrap();
    assert!(text.contains("<h1>1A</h1>") && text.contains("window.print()"));
}

#[test]
fn file_from_a_newer_version() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    let path = dir.path().join("nuovo.campanella");
    ok(&a, "school_new", json!({ "path": path, "name": "IC" }));
    ok(&a, "school_close", Value::Null);
    rusqlite::Connection::open(&path).unwrap().execute("UPDATE meta SET value = '99' WHERE key = 'schema'", []).unwrap();
    assert!(fails(&a, "school_open", json!({ "path": path })).contains("versione più nuova"));
}

#[test]
fn one_generation_at_a_time() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    let s = ok(&a, "school_new", json!({ "path": dir.path().join("ic.campanella"), "name": "IC", "sample": true }));
    let year = s["years"][0]["id"].clone();
    ok(&a, "generate_start", json!({ "year": year, "count": 3, "seconds": 60 }));
    assert!(fails(&a, "generate_start", json!({ "year": year })).contains("già una generazione"));
    assert!(fails(&a, "school_close", Value::Null).contains("aspetta"));
    ok(&a, "generate_cancel", Value::Null);
    let st = wait(&a);
    assert_eq!(st["cancelled"], true);
    assert_eq!(st["made"], 0);
}

/// A sat_runner that cannot run is an error, not drafts with every lesson unplaced.
#[test]
fn broken_solver_is_an_error() {
    let dir = tempfile::tempdir().unwrap();
    let broken = dir.path().join("sat_runner");
    std::fs::write(&broken, "non sono un programma").unwrap();
    let a = App::new(Config { sat_runner: Some(broken), work_dir: dir.path().join("work"), version: "0.0.0-test".into() });
    assert_eq!(ok(&a, "info", Value::Null)["engine"], "cp-sat");
    let s = ok(&a, "school_new", json!({ "path": dir.path().join("ic.campanella"), "name": "IC", "sample": true }));
    assert!(fails(&a, "generate_start", json!({ "year": s["years"][0]["id"], "count": 1, "seconds": 5 })).contains("non funziona"));
    assert_eq!(ok(&a, "generate_status", Value::Null)["running"], false);
}

/// The real sat_runner passes the check (with SAT_RUNNER set).
#[test]
#[ignore]
fn real_solver_passes_the_check() {
    let runner = std::env::var("SAT_RUNNER").expect("SAT_RUNNER");
    let dir = tempfile::tempdir().unwrap();
    orario_core::engines::cpsat::CpSat::new(runner.into(), 1, dir.path().to_path_buf()).check().unwrap();
}
