//! The commands of the interface, through `App::call` as the app and the use-case server use
//! them (engine: Pumpkin, no `sat_runner` needed).
use std::path::Path;
use std::time::{Duration, Instant};

use campanella_app::api::{App, Config};
use serde_json::{Value, json};

fn app(dir: &Path) -> App {
    App::new(Config::new(None, dir.join("work"), "0.0.0-test"))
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
    let path = dir.path().join("prova.cmpn");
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
    assert!(fails(&a, "school_open", json!({ "path": dir.path().join("nessuno.cmpn") })).contains("non esiste"));
    let other = dir.path().join("altro.txt");
    std::fs::write(&other, "ciao").unwrap();
    assert!(fails(&a, "school_open", json!({ "path": other })).contains("non è un archivio"));
    assert!(fails(&a, "year_new", json!({ "name": "2027/28" })).contains("nessun istituto"));
    assert!(fails(&a, "school_new", json!({ "path": dir.path().join("x.cmpn"), "name": "  " })).contains("nome"));
    assert!(fails(&a, "boh", Value::Null).contains("sconosciuto"));
}

#[test]
fn years_copy_rename_delete() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    let s = ok(&a, "school_new", json!({ "path": dir.path().join("ic.cmpn"), "name": "IC", "sample": true }));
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
    let path = dir.path().join("ic.cmpn");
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
    ok(&a, "school_new", json!({ "path": dir.path().join("ic.cmpn"), "name": "IC" }));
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
    let path = dir.path().join("nuovo.cmpn");
    ok(&a, "school_new", json!({ "path": path, "name": "IC" }));
    ok(&a, "school_close", Value::Null);
    rusqlite::Connection::open(&path).unwrap().execute("UPDATE meta SET value = '99' WHERE key = 'schema'", []).unwrap();
    assert!(fails(&a, "school_open", json!({ "path": path })).contains("versione più nuova"));
}

#[test]
fn one_generation_at_a_time() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    let s = ok(&a, "school_new", json!({ "path": dir.path().join("ic.cmpn"), "name": "IC", "sample": true }));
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
    let a = App::new(Config::new(Some(broken), dir.path().join("work"), "0.0.0-test"));
    assert_eq!(ok(&a, "info", Value::Null)["engine"], "cp-sat");
    let s = ok(&a, "school_new", json!({ "path": dir.path().join("ic.cmpn"), "name": "IC", "sample": true }));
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

/// A school year with the tiny problem and its final timetable (best of two drafts).
fn with_final(a: &App, dir: &Path) -> (Value, Value) {
    ok(a, "school_new", json!({ "path": dir.join("ic.cmpn"), "name": "IC" }));
    let year = ok(a, "year_new", json!({ "name": "2026/27" }))["id"].clone();
    ok(a, "year_save", json!({ "id": year, "problem": tiny() }));
    ok(a, "generate_start", json!({ "year": year, "count": 2, "seconds": 5 }));
    wait(a);
    let best = ok(a, "drafts", json!({ "year": year }))[0]["id"].clone();
    ok(a, "draft_choose", json!({ "id": best }));
    (year.clone(), ok(a, "year", json!({ "id": year })))
}

#[test]
fn backup_and_restore_everything() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    let (year, y) = with_final(&a, dir.path());
    ok(&a, "version_save", json!({ "year": year, "note": "Settembre" }));
    ok(&a, "year_new", json!({ "name": "2027/28", "copyFrom": year }));
    let backup = dir.path().join("copia.cmpn-backup");
    ok(&a, "backup_export", json!({ "path": backup }));

    let info = ok(&a, "backup_read", json!({ "path": backup }));
    assert_eq!(info["name"], "IC");
    assert_eq!(info["years"], json!([{ "name": "2026/27", "drafts": 2, "hasFinal": true, "versions": 1 }, { "name": "2027/28", "drafts": 0, "hasFinal": false, "versions": 0 }]));

    // Into a new file: the same institute.
    let b = app(dir.path());
    let s = ok(&b, "backup_restore", json!({ "backup": backup, "path": dir.path().join("ripristinato.cmpn") }));
    assert_eq!(s["name"], "IC");
    let id = s["years"].as_array().unwrap().iter().find(|y| y["name"] == "2026/27").unwrap()["id"].clone();
    let r = ok(&b, "year", json!({ "id": id }));
    assert_eq!(r["problem"], y["problem"]);
    assert_eq!(r["final"]["timetable"], y["final"]["timetable"]);
    assert!(r["final"]["draft"].is_i64(), "the final timetable still knows its draft");
    let versions = ok(&b, "versions", json!({ "year": id }));
    assert_eq!(versions[0]["note"], "Settembre");

    // Over the institute that is open: replaced, and opened again.
    ok(&a, "final_clear", json!({ "year": year }));
    let s = ok(&a, "backup_restore", json!({ "backup": backup, "path": dir.path().join("ic.cmpn") }));
    let id = s["years"].as_array().unwrap().iter().find(|y| y["name"] == "2026/27").unwrap()["id"].clone();
    assert_eq!(ok(&a, "year", json!({ "id": id }))["final"]["timetable"], y["final"]["timetable"]);
    assert!(!dir.path().join("ic.cmpn.ripristino").exists());

    // Not a backup, or from a newer app.
    let other = dir.path().join("altro.json");
    std::fs::write(&other, "{\"a\": 1}").unwrap();
    assert!(fails(&a, "backup_read", json!({ "path": other })).contains("non è un backup"));
    std::fs::write(&other, "{\"kind\": \"campanella-backup\", \"format\": 99}").unwrap();
    assert!(fails(&a, "backup_restore", json!({ "backup": other, "path": dir.path().join("x.cmpn") })).contains("più nuova"));
    assert!(!dir.path().join("x.cmpn").exists());
}

#[test]
fn demo_institute() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    let s = ok(&a, "school_new", json!({ "path": dir.path().join("demo.cmpn"), "name": "Demo", "sample": "demo" }));
    assert_eq!(s["name"], "Demo");
    let y = ok(&a, "year", json!({ "id": s["years"][0]["id"] }));
    assert_eq!(y["problem"]["sites"].as_array().unwrap().len(), 2);
    assert_eq!(y["issues"].as_array().unwrap().len(), 1);
    assert_eq!(y["issues"][0]["blocking"], false);
    // Ready to show: drafts and a final timetable with nothing blocking.
    assert_eq!(y["final"]["counts"]["blocking"], 0);
    assert_eq!(s["years"][0]["drafts"], 3);
}

/// The backup of the demo in the repository (demo/) is restored, and its data are those of the
/// demo of this version (regenerate it with `cargo run -p campanella-app --example demo-backup`).
#[test]
fn demo_backup_in_the_repository() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    let file = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../demo/demo-secondaria.cmpn-backup");
    let s = ok(&a, "backup_restore", json!({ "backup": file, "path": dir.path().join("demo.cmpn") }));
    let y = ok(&a, "year", json!({ "id": s["years"][0]["id"] }));
    assert_eq!(y["problem"], serde_json::to_value(orario_core::demo::secondaria()).unwrap());
    assert_eq!(y["final"]["counts"]["blocking"], 0);
    assert!(ok(&a, "drafts", json!({ "year": y["id"] })).as_array().unwrap().len() >= 2);
}

#[test]
fn move_lessons_by_hand() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    let (year, y) = with_final(&a, dir.path());
    let t = y["final"]["timetable"].clone();
    let x0 = t["placements"].as_array().unwrap().iter().find(|p| p["activity"] == "x" && p["index"] == 0).unwrap().clone();
    let moves = ok(&a, "moves", json!({ "year": year, "timetable": t, "activity": "x", "index": 0 }));
    // Every other period of the two days (all full): each one a swap with a lesson of 1A.
    assert_eq!(moves.as_array().unwrap().len(), 5);
    for m in moves.as_array().unwrap() {
        assert_ne!(m["slot"], x0["slot"]);
        assert!(m["swap"].is_object(), "{m}");
    }
    // Swapping with Italian itself changes nothing; with Mathematics, t1 and t2 may clash.
    let m = &moves[0];
    let swap = (m["swap"]["activity"].as_str().unwrap(), m["swap"]["index"].as_u64().unwrap() as u8);
    let moved = campanella_app::api::apply_move(&serde_json::from_value(t.clone()).unwrap(), "x", 0, serde_json::from_value(m["slot"].clone()).unwrap(), Some(swap));
    let e = ok(&a, "evaluate", json!({ "year": year, "timetable": moved }));
    assert_eq!(e["counts"], m["counts"]);
    ok(&a, "final_save", json!({ "year": year, "timetable": moved }));
    let after = ok(&a, "year", json!({ "id": year }));
    let x0b = after["final"]["timetable"]["placements"].as_array().unwrap().iter().find(|p| p["activity"] == "x" && p["index"] == 0).unwrap().clone();
    assert_eq!(x0b["slot"], m["slot"]);
    assert_eq!(x0b["pinned"], true);
    assert_eq!(after["final"]["draft"], y["final"]["draft"]);
    assert!(fails(&a, "moves", json!({ "year": year, "timetable": t, "activity": "x", "index": 9 })).contains("non trovata"));
}

#[test]
fn substitute_a_teacher_and_go_back() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    let (year, y) = with_final(&a, dir.path());
    let mut p = y["problem"].clone();
    p["teachers"][0]["hours"] = json!(6);
    p["constraints"] = json!([{ "id": "r1", "weight": "low", "rule": { "type": "max_daily_periods", "teacher": "t1", "max": 3 } }]);
    ok(&a, "year_save", json!({ "id": year, "problem": p }));

    let r = ok(&a, "substitute", json!({ "year": year, "teacher": "t1", "name": "Carla Neri", "from": "10/01/2027", "keepRules": true }));
    assert_eq!(r["teacher"], "carla-neri");
    let now = ok(&a, "year", json!({ "id": year }));
    let teachers = now["problem"]["teachers"].as_array().unwrap();
    assert_eq!(teachers[0], json!({ "id": "carla-neri", "name": "Carla Neri", "hours": 6, "note": "Sostituisce Rossi dal 10/01/2027" }));
    assert!(!now["problem"].to_string().contains("\"t1\""));
    assert_eq!(now["final"]["timetable"], y["final"]["timetable"]);
    assert_eq!(now["rules"][0]["text"]["it"], "Carla Neri: al massimo 3 ore al giorno");

    let versions = ok(&a, "versions", json!({ "year": year }));
    assert_eq!(versions[0]["note"], "Prima della sostituzione di Rossi con Carla Neri (dal 10/01/2027)");
    let old = ok(&a, "version", json!({ "id": versions[0]["id"] }));
    assert_eq!(old["problem"]["teachers"][0]["name"], "Rossi");

    // Without the rules; then back to the version before the change.
    ok(&a, "substitute", json!({ "year": year, "teacher": "carla-neri", "name": "Carla Neri", "from": "01/02/2027" }));
    let now = ok(&a, "year", json!({ "id": year }));
    assert_eq!(now["problem"]["teachers"][0]["id"], "carla-neri-2");
    assert_eq!(now["rules"], json!([]));
    let s = ok(&a, "version_restore", json!({ "id": versions[0]["id"] }));
    assert_eq!(s["years"][0]["versions"], 3);
    assert_eq!(ok(&a, "year", json!({ "id": year }))["problem"]["teachers"][0]["name"], "Rossi");
    assert!(fails(&a, "substitute", json!({ "year": year, "teacher": "t1", "name": " ", "from": "x" })).contains("manca il nome"));
    ok(&a, "version_delete", json!({ "id": versions[0]["id"] }));
}

#[test]
fn choosing_a_new_draft_keeps_the_old_final() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    let (year, y) = with_final(&a, dir.path());
    let other = ok(&a, "drafts", json!({ "year": year })).as_array().unwrap().iter().find(|d| d["id"] != y["final"]["draft"]).unwrap()["id"].clone();
    ok(&a, "draft_choose", json!({ "id": other }));
    let v = ok(&a, "versions", json!({ "year": year }));
    assert_eq!(v.as_array().unwrap().len(), 1);
    assert_eq!(ok(&a, "version", json!({ "id": v[0]["id"] }))["timetable"], y["final"]["timetable"]);
    // Choosing the same draft again adds nothing.
    ok(&a, "draft_choose", json!({ "id": other }));
    assert_eq!(ok(&a, "versions", json!({ "year": year })).as_array().unwrap().len(), 1);
}

/// Mid-year: a teacher can no longer come on Monday, and a new draft starts from the final
/// timetable. Returns the report the final timetable has with the new rule, the timetables before
/// and after, the new draft and the lessons of that teacher.
fn monday_change(a: &App, dir: &Path, seconds: u64) -> (Value, Value, Value, Value, Vec<String>) {
    // The demo comes with its final timetable.
    let s = ok(a, "school_new", json!({ "path": dir.join("ic.cmpn"), "name": "IC", "sample": "demo" }));
    let year = s["years"][0]["id"].clone();
    let y = ok(a, "year", json!({ "id": year }));
    let p: orario_core::model::Problem = serde_json::from_value(y["problem"].clone()).unwrap();
    let hers: Vec<String> = p.activities.iter().filter(|x| x.teachers.iter().any(|t| t == "bellandi")).map(|x| x.id.clone()).collect();
    let mut problem = y["problem"].clone();
    problem["constraints"].as_array_mut().unwrap().push(json!({ "id": "feb", "weight": "hard", "rule": { "type": "unavailable", "teacher": "bellandi", "day": 0 }, "note": "Da febbraio" }));
    ok(a, "year_save", json!({ "id": year, "problem": problem }));
    let start = ok(a, "year", json!({ "id": year }))["final"]["report"].clone();
    ok(a, "generate_start", json!({ "year": year, "count": 1, "seconds": seconds, "keep": true }));
    let st = wait(a);
    assert_eq!(st["made"], 1, "{st}");
    let drafts = ok(a, "drafts", json!({ "year": year }));
    let newest = drafts.as_array().unwrap().iter().max_by_key(|x| x["id"].as_i64()).unwrap();
    let d = ok(a, "draft", json!({ "id": newest["id"] }));
    (start, y["final"]["timetable"].clone(), d["timetable"].clone(), d, hers)
}

fn on_monday(t: &Value, hers: &[String]) -> usize {
    t["placements"].as_array().unwrap().iter().filter(|p| hers.iter().any(|h| p["activity"] == h.as_str()) && p["slot"]["day"] == 0).count()
}

/// With any solver, a draft that starts from the final timetable is never worse than it, and
/// nothing becomes pinned along the way.
#[test]
fn generate_again_never_worse() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    let (start, before, after, d, hers) = monday_change(&a, dir.path(), 5);
    assert!(on_monday(&before, &hers) > 0, "the test needs a day she teaches");
    assert!(d["report"]["score"].as_i64() <= start["score"].as_i64(), "{} > {}", d["report"]["score"], start["score"]);
    assert!(after["placements"].as_array().unwrap().iter().all(|p| p["pinned"] == false));
}

/// With CP-SAT, which starts from the final timetable: her Monday lessons go, a few others move
/// to make room, the rest stays where it was.
#[test]
#[ignore = "needs SAT_RUNNER"]
fn cpsat_changes_as_little_as_possible() {
    let dir = tempfile::tempdir().unwrap();
    let runner = std::env::var_os("SAT_RUNNER").expect("SAT_RUNNER");
    let a = App::new(Config::new(Some(runner.into()), dir.path().join("work"), "0.0.0-test"));
    let (_, before, after, d, hers) = monday_change(&a, dir.path(), 60);
    assert_eq!(on_monday(&after, &hers), 0, "{}", d["report"]);
    assert_eq!(d["counts"]["blocking"], 0, "{}", d["report"]);
    let slot = |t: &Value, act: &Value, i: &Value| t["placements"].as_array().unwrap().iter().find(|p| &p["activity"] == act && &p["index"] == i).map(|p| p["slot"].clone());
    let moved = before["placements"].as_array().unwrap().iter().filter(|pl| slot(&after, &pl["activity"], &pl["index"]) != Some(pl["slot"].clone())).count();
    let total = before["placements"].as_array().unwrap().len();
    eprintln!("moved {moved} of {total}");
    assert!(moved > 0 && moved < total / 10, "moved {moved} of {total}");
}

#[test]
fn files_of_the_first_version_are_updated() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    // A file of version 0.1, with its old extension.
    let path = dir.path().join("vecchio.campanella");
    ok(&a, "school_new", json!({ "path": path, "name": "IC" }));
    ok(&a, "school_close", Value::Null);
    let db = rusqlite::Connection::open(&path).unwrap();
    db.execute_batch("DROP TABLE versions; UPDATE meta SET value = '1' WHERE key = 'schema';").unwrap();
    drop(db);
    let s = ok(&a, "school_open", json!({ "path": path }));
    assert_eq!(s["years"], json!([]));
    let year = ok(&a, "year_new", json!({ "name": "2026/27" }))["id"].clone();
    assert_eq!(ok(&a, "versions", json!({ "year": year })), json!([]));
}

/// The rules from a sentence, with a fake OpenRouter: what is sent has no names, what comes back
/// is a proposal (nothing saved).
#[test]
fn rules_from_a_sentence() {
    let server = tiny_http::Server::http("127.0.0.1:0").unwrap();
    let url = format!("http://{}", server.server_addr().to_ip().unwrap());
    let seen = std::sync::Arc::new(std::sync::Mutex::new(Vec::<(String, String)>::new()));
    let log = seen.clone();
    std::thread::spawn(move || {
        for mut req in server.incoming_requests() {
            let mut body = String::new();
            req.as_reader().read_to_string(&mut body).unwrap();
            let auth = req.headers().iter().find(|h| h.field.equiv("Authorization")).map(|h| h.value.to_string()).unwrap_or_default();
            log.lock().unwrap().push((auth.clone(), body));
            let answer = if auth == "Bearer giusta" {
                let content = json!({ "rules": [{ "type": "free_days", "weight": "high", "count": 1, "days": [4] }], "unsupported": "" }).to_string();
                (200, json!({ "choices": [{ "message": { "content": content } }] }))
            } else {
                (401, json!({ "error": { "message": "No auth" } }))
            };
            let _ = req.respond(tiny_http::Response::from_string(answer.1.to_string()).with_status_code(answer.0));
        }
    });
    let dir = tempfile::tempdir().unwrap();
    let mut config = Config::new(None, dir.path().join("work"), "0.0.0-test");
    config.ai_url = url;
    let a = App::new(config);
    let s = ok(&a, "school_new", json!({ "path": dir.path().join("demo.cmpn"), "name": "Demo", "sample": "demo" }));
    let year = s["years"][0]["id"].clone();
    let ask = json!({ "year": year, "teacher": "bellandi", "text": "La Bellandi vorrebbe il venerdì libero" });
    assert_eq!(ok(&a, "ai_status", Value::Null)["configured"], false);
    assert!(fails(&a, "ai_rules", ask.clone()).contains("manca la chiave"));
    ok(&a, "ai_key_set", json!({ "key": "sbagliata" }));
    assert!(fails(&a, "ai_rules", ask.clone()).contains("rifiuta la chiave"));
    ok(&a, "ai_key_set", json!({ "key": " giusta " }));
    assert_eq!(ok(&a, "ai_status", Value::Null)["configured"], true);
    assert_eq!(ok(&a, "ai_status", Value::Null)["models"][0]["id"], "anthropic/claude-haiku-5.5");
    let r = ok(&a, "ai_rules", ask.clone());
    assert_eq!(r["model"], "anthropic/claude-haiku-5.5");
    assert_eq!(r["sent"], "La [DOCENTE] vorrebbe il venerdì libero");
    assert_eq!(r["rules"][0]["text"]["it"], "Anna Bellandi: il venerdì libero");
    assert_eq!(r["rules"][0]["weight"], "high");
    // Another model, chosen in Settings; a name that is not an OpenRouter id is refused here.
    let mut other = ask.clone();
    other["model"] = json!("mistralai/mistral-5-flash");
    assert_eq!(ok(&a, "ai_rules", other.clone())["model"], "mistralai/mistral-5-flash");
    other["model"] = json!("mistral");
    assert!(fails(&a, "ai_rules", other).contains("non è un modello di OpenRouter"));
    let bodies = seen.lock().unwrap();
    assert_eq!(bodies.len(), 3);
    assert!(!bodies[1].1.contains("Bellandi") && !bodies[1].1.contains("Anna"));
    let sent: Value = serde_json::from_str(&bodies[2].1).unwrap();
    assert_eq!(sent["model"], "mistralai/mistral-5-flash");
    ok(&a, "ai_key_set", json!({ "key": null }));
    assert_eq!(ok(&a, "ai_status", Value::Null)["configured"], false);
}

type Seen = std::sync::Arc<std::sync::Mutex<Vec<Value>>>;

/// A fake OpenRouter that accepts the key "giusta" and answers by the kind of request (the name
/// of the JSON schema); every request body is kept in `Seen`.
fn fake_openrouter() -> (String, Seen) {
    let server = tiny_http::Server::http("127.0.0.1:0").unwrap();
    let url = format!("http://{}", server.server_addr().to_ip().unwrap());
    let seen: Seen = Default::default();
    let log = seen.clone();
    std::thread::spawn(move || {
        for mut req in server.incoming_requests() {
            let mut body = String::new();
            req.as_reader().read_to_string(&mut body).unwrap();
            let body: Value = serde_json::from_str(&body).unwrap();
            log.lock().unwrap().push(body.clone());
            let user = body["messages"][1]["content"].as_str().unwrap_or_default().to_string();
            let content = match body["response_format"]["json_schema"]["name"].as_str().unwrap_or_default() {
                // One line per teacher: "D7: …"; a line without a code is not assigned.
                "richieste" => {
                    let asked = user.split("Richieste:\n").nth(1).unwrap_or_default();
                    let mut requests = Vec::new();
                    let mut unassigned = Vec::new();
                    for line in asked.lines().filter(|l| !l.trim().is_empty()) {
                        match line.split_once(':').filter(|(c, _)| c.starts_with('D') && c[1..].chars().all(|x| x.is_ascii_digit())) {
                            Some((code, rest)) => {
                                let rule = if rest.contains("venerdì") { json!({ "type": "free_days", "weight": "high", "count": 1, "days": [4] }) } else { json!({ "type": "unavailable", "weight": "hard", "day": 0, "from": null, "to": "10:00" }) };
                                requests.push(json!({ "teacher": code, "quote": rest.trim(), "rules": [rule], "unsupported": "" }));
                            }
                            None => unassigned.push(json!(line.trim())),
                        }
                    }
                    json!({ "requests": requests, "unassigned": unassigned })
                }
                // Echoes the first code it finds, to check that it comes back as a name.
                "spiegazione" => {
                    let code = user.split(|c: char| !c.is_alphanumeric()).find(|w| w.len() > 1 && w.starts_with('D') && w[1..].chars().all(|x| x.is_ascii_digit())).unwrap_or("nessuno").to_string();
                    json!({ "summary": format!("Riguarda {code}."), "items": [{ "warning": format!("{code} ha un problema"), "why": "perché sì", "advice": format!("parlane con {code}") }] })
                }
                "confronto" => {
                    let code = user.split(|c: char| !c.is_alphanumeric()).find(|w| w.len() > 1 && w.starts_with('D') && w[1..].chars().all(|x| x.is_ascii_digit())).unwrap_or("nessuno").to_string();
                    json!({ "summary": "A è meglio.", "points": [format!("{code} ci guadagna")] })
                }
                "guida" => json!({ "answer": format!("Vedi [Le regole](04-regole.md). {}", if user.contains("=== 04-regole.md ===") && !user.contains("![") { "ok" } else { "no" }) }),
                "assistente" => {
                    let code = user.split("La conversazione:").nth(1).unwrap_or_default().split(|c: char| !c.is_alphanumeric()).find(|w| w.len() > 1 && w.starts_with('D') && w[1..].chars().all(|x| x.is_ascii_digit())).unwrap_or("D1").to_string();
                    json!({ "answer": format!("Per {code} usa **Nuova regola**."), "actions": [
                        { "type": "add_rules", "teacher": code, "rules": [{ "type": "unavailable", "weight": "hard", "day": 0, "from": null, "to": "10:00" }] },
                        { "type": "add_rules", "teacher": "D999", "rules": [] },
                        { "type": "open_chapter", "file": "04-regole.md" }
                    ] })
                }
                other => json!({ "error": format!("non previsto: {other}") }),
            };
            let answer = json!({ "choices": [{ "message": { "content": content.to_string() } }] });
            let _ = req.respond(tiny_http::Response::from_string(answer.to_string()));
        }
    });
    (url, seen)
}

fn ai_app(dir: &Path, url: &str) -> (App, Value) {
    let mut config = Config::new(None, dir.join("work"), "0.0.0-test");
    config.ai_url = url.to_string();
    let a = App::new(config);
    let s = ok(&a, "school_new", json!({ "path": dir.join("demo.cmpn"), "name": "Demo", "sample": "demo" }));
    ok(&a, "ai_key_set", json!({ "key": "giusta" }));
    (a, s["years"][0]["id"].clone())
}

/// The requests of many teachers at once: by teacher, no names sent, rules already in the data
/// marked, requests without a teacher apart.
#[test]
fn rules_for_many_teachers_at_once() {
    let (url, seen) = fake_openrouter();
    let dir = tempfile::tempdir().unwrap();
    let (a, year) = ai_app(dir.path(), &url);
    let text = "Bellandi: vorrebbe il venerdì libero\nPaolo Conti: il lunedì non prima delle 10\nMario Bianchi: il venerdì libero";
    let r = ok(&a, "ai_rules_batch", json!({ "year": year, "text": text }));
    let sent = serde_json::to_string(&seen.lock().unwrap()[0]).unwrap();
    assert!(!sent.contains("Bellandi") && !sent.contains("Conti") && !sent.contains("Paolo"), "{sent}");
    assert!(sent.contains("Plesso Castello"));
    let req = r["requests"].as_array().unwrap();
    assert_eq!(req.len(), 2);
    assert_eq!(req[0]["name"], "Anna Bellandi");
    assert_eq!(req[0]["quote"], "vorrebbe il venerdì libero");
    // The demo already has Bellandi's free Friday.
    assert_eq!(req[0]["rules"][0]["exists"], true);
    assert_eq!(req[1]["teacher"], "conti");
    assert_eq!(req[1]["rules"][0]["text"]["it"], "Paolo Conti: non disponibile il lunedì fino alle 10:00");
    assert_eq!(req[1]["rules"][0]["exists"], false);
    assert_eq!(r["unassigned"], json!(["Mario Bianchi: il venerdì libero"]));
    assert!(r["sent"].as_str().unwrap().contains("Mario Bianchi"));
    assert!(fails(&a, "ai_rules_batch", json!({ "year": year, "text": " " })).contains("incolla"));
}

fn wait_remedies(a: &App) -> Value {
    let t = Instant::now();
    loop {
        let st = ok(a, "remedies_status", Value::Null);
        if st["running"] == false {
            return st;
        }
        assert!(t.elapsed() < Duration::from_secs(120), "{st}");
        std::thread::sleep(Duration::from_millis(100));
    }
}

/// A mandatory rule that cannot be kept (Rossi off on Monday, with six lessons in two days of
/// three): the remedy makes it important, and its timetable has nothing blocking. Applied, the
/// rule changes and the timetable becomes a draft.
#[test]
fn remedies_for_the_warnings() {
    let dir = tempfile::tempdir().unwrap();
    let a = app(dir.path());
    ok(&a, "school_new", json!({ "path": dir.path().join("ic.cmpn"), "name": "IC" }));
    let year = ok(&a, "year_new", json!({ "name": "2026/27" }))["id"].clone();
    let mut p = tiny();
    p["constraints"] = json!([{ "id": "r1", "weight": "hard", "rule": { "type": "unavailable", "teacher": "t1", "day": 0, "from": null, "to": null }, "note": "" }]);
    ok(&a, "year_save", json!({ "id": year, "problem": p }));
    assert!(fails(&a, "remedies_start", json!({ "year": year })).contains("orario definitivo"));
    ok(&a, "generate_start", json!({ "year": year, "count": 1, "seconds": 3 }));
    wait(&a);
    let best = ok(&a, "drafts", json!({ "year": year }))[0].clone();
    assert!(best["counts"]["blocking"].as_u64().unwrap() > 0, "{best}");
    ok(&a, "draft_choose", json!({ "id": best["id"] }));

    ok(&a, "remedies_start", json!({ "year": year, "seconds": 3 }));
    assert!(fails(&a, "generate_start", json!({ "year": year })).contains("rimedi"));
    let st = wait_remedies(&a);
    assert_eq!(st["error"], Value::Null);
    assert_eq!(st["done"], st["total"]);
    let found = st["found"].as_array().unwrap();
    let i = found.iter().position(|r| r["constraint"] == "r1").unwrap_or_else(|| panic!("{st}"));
    let r = &found[i];
    assert_eq!((r["from"].as_str(), r["to"].as_str()), (Some("hard"), Some("high")));
    assert_eq!(r["after"]["blocking"], 0, "{r}");
    assert_eq!(r["rule"]["it"], "Rossi: non disponibile il lunedì");
    assert!(r.get("timetable").is_none());

    let d = ok(&a, "remedies_apply", json!({ "year": year, "index": i }))["draft"].clone();
    let y = ok(&a, "year", json!({ "id": year }));
    assert_eq!(y["problem"]["constraints"][0]["weight"], "high");
    let drafts = ok(&a, "drafts", json!({ "year": year }));
    let made = drafts.as_array().unwrap().iter().find(|x| x["id"] == d).unwrap();
    assert_eq!(made["counts"]["blocking"], 0, "{made}");
    // Used: a second apply needs a new search.
    assert!(fails(&a, "remedies_apply", json!({ "year": year, "index": i })).contains("rimedio non trovato"));
}

/// The warnings explained: no names leave, the codes in the answer come back as names.
#[test]
fn warnings_explained() {
    let (url, seen) = fake_openrouter();
    let dir = tempfile::tempdir().unwrap();
    let (a, year) = ai_app(dir.path(), &url);
    let r = ok(&a, "ai_explain", json!({ "year": year, "lang": "it" }));
    let body = seen.lock().unwrap()[0].clone();
    let sent = body.to_string();
    assert!(!sent.contains("Lombardi") && !sent.contains("Bellandi"), "{sent}");
    assert!(sent.contains("Scrivi la risposta in italiano"));
    let user = body["messages"][1]["content"].as_str().unwrap();
    assert!(user.contains("Avvisi dell'orario:\n- grave: "), "{user}");
    let summary = r["summary"].as_str().unwrap();
    let who = summary.trim_start_matches("Riguarda ").trim_end_matches('.');
    let y = ok(&a, "year", json!({ "id": year }));
    assert!(y["problem"]["teachers"].as_array().unwrap().iter().any(|t| t["name"] == who), "{summary}");
    assert_eq!(r["items"][0]["advice"], format!("parlane con {who}"));
    assert_eq!(r["sent"], user);
}

/// Two drafts compared: only the teachers and rules that differ; the AI's summary with names.
#[test]
fn drafts_compared() {
    let (url, seen) = fake_openrouter();
    let dir = tempfile::tempdir().unwrap();
    let (a, year) = ai_app(dir.path(), &url);
    let d = ok(&a, "drafts", json!({ "year": year }));
    let (x, y) = (d[0]["id"].clone(), d[1]["id"].clone());
    let c = ok(&a, "drafts_compare", json!({ "a": x, "b": y }));
    assert!(c["moved"].as_u64().unwrap() > 0, "{c}");
    let rows = c["teachers"].as_array().unwrap();
    assert!(!rows.is_empty());
    assert!(rows.iter().all(|r| r["a"] != r["b"]));
    assert!(c["rules"].as_array().unwrap().iter().all(|r| r["a"] != r["b"]));
    let same = ok(&a, "drafts_compare", json!({ "a": x, "b": x }));
    assert_eq!((same["moved"].as_u64(), same["teachers"].as_array().unwrap().len()), (Some(0), 0));

    let r = ok(&a, "ai_compare", json!({ "a": x, "b": y, "lang": "en" }));
    let sent = seen.lock().unwrap()[0].to_string();
    assert!(sent.contains("Write the answer in English"));
    for t in rows {
        assert!(!sent.contains(t["name"].as_str().unwrap()), "{sent}");
    }
    let point = r["points"][0].as_str().unwrap();
    let who = point.trim_end_matches(" ci guadagna");
    assert!(rows.iter().any(|t| t["name"] == who), "{point}");
}

/// A question about the app: the manual goes without pictures, the answer comes back as it is.
#[test]
fn questions_about_the_app() {
    let (url, seen) = fake_openrouter();
    let dir = tempfile::tempdir().unwrap();
    let (a, _) = ai_app(dir.path(), &url);
    let chapters = json!([{ "file": "04-regole.md", "text": "# Le regole\n\n![figura](img/x.png)\n\n**Nuova regola** aggiunge una regola." }]);
    let r = ok(&a, "ai_help", json!({ "question": "Come aggiungo una regola?", "chapters": chapters, "lang": "it" }));
    assert_eq!(r["answer"], "Vedi [Le regole](04-regole.md). ok");
    let user = seen.lock().unwrap()[0]["messages"][1]["content"].as_str().unwrap().to_string();
    assert!(user.ends_with("Domanda: Come aggiungo una regola?"), "{user}");
    assert!(fails(&a, "ai_help", json!({ "question": " ", "chapters": [] })).contains("domanda"));
}

/// An agent installed on the computer in OpenRouter's place (a fake Claude Code): no key needed,
/// what it gets has no names, the answer becomes rules; an agent that is not there is said so.
#[cfg(unix)]
#[test]
fn rules_from_an_installed_agent() {
    use std::os::unix::fs::PermissionsExt;
    let dir = tempfile::tempdir().unwrap();
    let fake = dir.path().join("claude");
    let seen = dir.path().join("visto.txt");
    let answer = r#"{"type":"result","is_error":false,"result":"","structured_output":{"rules":[{"type":"unavailable","weight":"hard","day":0,"from":null,"to":"10:00"}],"unsupported":""}}"#;
    std::fs::write(&fake, format!("#!/bin/sh\ncat > '{}'\necho '{answer}'\n", seen.display())).unwrap();
    std::fs::set_permissions(&fake, std::fs::Permissions::from_mode(0o755)).unwrap();
    let mut config = Config::new(None, dir.path().join("work"), "0.0.0-test");
    config.agents = Some(vec![("claude".into(), fake.clone())]);
    let a = App::new(config);
    let s = ok(&a, "school_new", json!({ "path": dir.path().join("demo.cmpn"), "name": "Demo", "sample": "demo" }));
    let year = s["years"][0]["id"].clone();

    let agents = ok(&a, "ai_agents", Value::Null);
    assert_eq!(agents[0]["kind"], "claude");
    assert_eq!(agents[0]["path"], json!(fake));
    assert!(agents[1]["path"].is_null());

    let r = ok(&a, "ai_rules", json!({ "year": year, "teacher": "bellandi", "text": "Anna Bellandi il lunedì entra alle 10", "engine": "claude" }));
    assert_eq!(r["model"], "Claude Code");
    assert_eq!(r["rules"].as_array().unwrap().len(), 1);
    let sent = std::fs::read_to_string(&seen).unwrap();
    assert!(sent.contains("[DOCENTE]") && !sent.contains("Bellandi"), "{sent}");
    assert!(sent.contains("\"rules\""), "the schema goes with the prompt: {sent}");

    assert!(fails(&a, "ai_rules", json!({ "year": year, "teacher": "bellandi", "text": "x", "engine": "codex" })).contains("non è installato"));
    assert!(fails(&a, "ai_rules", json!({ "year": year, "teacher": "bellandi", "text": "x" })).contains("chiave"));
}

/// The «Assistente»: the page and the question leave without names, the answer comes back with
/// them; proposed actions are checked (an unknown teacher is dropped), nothing is saved.
#[test]
fn the_assistant_answers_on_the_page() {
    let (url, seen) = fake_openrouter();
    let dir = tempfile::tempdir().unwrap();
    let (a, year) = ai_app(dir.path(), &url);
    let chapters = json!([{ "file": "04-regole.md", "text": "# Le regole dei docenti\n\nTesto." }]);
    let before = ok(&a, "year", json!({ "id": year }))["problem"]["constraints"].as_array().unwrap().len();
    let r = ok(&a, "ai_chat", json!({
        "messages": [{ "role": "user", "text": "Anna Bellandi il lunedì non può prima delle 10: come faccio?" }],
        "page": { "view": "data", "year": year, "teacher": "bellandi" },
        "chapters": chapters, "lang": "it"
    }));
    assert_eq!(r["answer"], "Per Anna Bellandi usa **Nuova regola**.");
    let actions = r["actions"].as_array().unwrap();
    assert_eq!(actions.len(), 2, "{r}");
    assert_eq!(actions[0]["type"], "add_rules");
    assert_eq!(actions[0]["teacher"], "bellandi");
    assert_eq!(actions[0]["rules"][0]["text"]["it"], "Anna Bellandi: non disponibile il lunedì fino alle 10:00");
    assert_eq!(actions[1]["title"], "Le regole dei docenti");
    assert!(r["dropped"][0].as_str().unwrap().contains("D999"));
    let body = seen.lock().unwrap()[0].to_string();
    assert!(!body.contains("Bellandi") && body.contains("Docente in vista"), "{body}");
    assert_eq!(ok(&a, "year", json!({ "id": year }))["problem"]["constraints"].as_array().unwrap().len(), before);
    assert!(fails(&a, "ai_chat", json!({ "messages": [{ "role": "user", "text": " " }], "chapters": [] })).contains("domanda"));
}
