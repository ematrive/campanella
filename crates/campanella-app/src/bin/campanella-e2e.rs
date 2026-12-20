//! The backend over HTTP, for the use-case tests (tests/casi-uso): the interface runs in
//! Chromium with `invoke("call", …)` sent here, so a use case goes through the real backend, the
//! real institute file and the real solver.
//!
//!   campanella-e2e [port]        (default 1432; SAT_RUNNER=/path/sat_runner for CP-SAT,
//!                                 OPENROUTER_BASE_URL=http://… for a fake OpenRouter,
//!                                 CAMPANELLA_AGENTS=claude=/path;… for fake agents)
//!
//! POST /call {"cmd": "...", "args": {...}} → {"ok": value} or {"err": {"it", "en"}}.
//! Only for tests: it listens on 127.0.0.1 and has no authentication.
use campanella_app::api::{App, Config};
use serde_json::{Value, json};
use tiny_http::{Header, Method, Response, Server};

fn main() {
    let port: u16 = std::env::args().nth(1).and_then(|p| p.parse().ok()).unwrap_or(1432);
    let mut config = Config::new(std::env::var_os("SAT_RUNNER").map(Into::into), std::env::temp_dir().join(format!("campanella-e2e-{port}")), env!("CARGO_PKG_VERSION"));
    // The tests answer in OpenRouter's place (tests/casi-uso/fixtures.ts).
    if let Ok(url) = std::env::var("OPENROUTER_BASE_URL") {
        config.ai_url = url;
    }
    // Fixed agents, "claude=/path;codex=/path" (tests/casi-uso/fake-agent.mjs): none is looked
    // for on the computer.
    if let Ok(list) = std::env::var("CAMPANELLA_AGENTS") {
        config.agents = Some(list.split(';').filter_map(|e| e.split_once('=')).map(|(k, p)| (k.to_string(), p.into())).collect());
    }
    let app = App::new(config);
    let server = Server::http(("127.0.0.1", port)).expect("porta occupata");
    eprintln!("campanella-e2e su http://127.0.0.1:{port} (motore: {})", app.engine_name());
    let cors = [Header::from_bytes("Access-Control-Allow-Origin", "*").unwrap(), Header::from_bytes("Access-Control-Allow-Headers", "content-type").unwrap(), Header::from_bytes("Content-Type", "application/json").unwrap()];
    for mut req in server.incoming_requests() {
        if req.method() == &Method::Options {
            let mut r = Response::empty(204);
            for h in &cors {
                r.add_header(h.clone());
            }
            let _ = req.respond(r);
            continue;
        }
        let mut body = String::new();
        let _ = req.as_reader().read_to_string(&mut body);
        let out = match serde_json::from_str::<Value>(&body) {
            Ok(v) => {
                let cmd = v["cmd"].as_str().unwrap_or_default().to_string();
                let args = v.get("args").cloned().unwrap_or(Value::Null);
                match app.call(&cmd, &args) {
                    Ok(v) => json!({ "ok": v }),
                    Err(e) => json!({ "err": e }),
                }
            }
            Err(e) => json!({ "err": { "it": e.to_string(), "en": e.to_string() } }),
        };
        let mut r = Response::from_string(out.to_string());
        for h in &cors {
            r.add_header(h.clone());
        }
        let _ = req.respond(r);
    }
}
