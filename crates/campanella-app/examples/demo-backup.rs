//! Writes demo/demo-secondaria.campanella-backup: the demo school (orario_core::demo) with three
//! drafts made by CP-SAT and the best one chosen as final timetable. To be run again when the
//! demo's data change (the test `demo_backup_in_the_repository` says so):
//!
//!   SAT_RUNNER=/path/sat_runner cargo run --release -p campanella-app --example demo-backup
use std::path::Path;
use std::time::Duration;

use campanella_app::api::{App, Config};
use serde_json::{Value, json};

fn main() {
    let runner = std::env::var_os("SAT_RUNNER").expect("SAT_RUNNER: the demo's drafts are made with CP-SAT");
    let dir = std::env::temp_dir().join(format!("campanella-demo-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let a = App::new(Config::new(Some(runner.into()), dir.join("work"), env!("CARGO_PKG_VERSION")));
    let call = |cmd: &str, args: Value| a.call(cmd, &args).unwrap_or_else(|e| panic!("{cmd}: {}", e.it));
    let s = call("school_new", json!({ "path": dir.join("demo.campanella"), "name": orario_core::demo::NAME, "sample": "demo" }));
    let year = s["years"][0]["id"].clone();
    call("generate_start", json!({ "year": year, "count": 3, "seconds": 90 }));
    loop {
        let st = call("generate_status", Value::Null);
        if st["running"] == false {
            assert_eq!(st["made"], 3, "{st}");
            break;
        }
        std::thread::sleep(Duration::from_millis(500));
    }
    let drafts = call("drafts", json!({ "year": year }));
    println!("{}", serde_json::to_string_pretty(&drafts).unwrap());
    call("draft_choose", json!({ "id": drafts[0]["id"] }));
    let out = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../demo/demo-secondaria.campanella-backup");
    call("backup_export", json!({ "path": out }));
    let y = call("year", json!({ "id": year }));
    for v in y["final"]["report"]["violations"].as_array().unwrap() {
        println!("{} {}", v["severity"], v["text"]["it"]);
    }
    println!("{}", out.display());
    let _ = std::fs::remove_dir_all(&dir);
}
