//! The desktop app: a window over `campanella_app::api::App` (one `call` command for all of
//! them), plus what only the desktop does (opening the printed page, updates).
mod secrets;

use std::path::PathBuf;
use std::sync::Arc;

use campanella_app::api::{App, Config};
use campanella_app::error::Error;
use serde_json::Value;
use tauri::{Manager, RunEvent, State};

#[tauri::command(async)]
fn call(handle: tauri::AppHandle, state: State<'_, App>, cmd: String, args: Value) -> Result<Value, Error> {
    let out = state.call(&cmd, &args)?;
    // The printed page opens in the browser, which shows its print dialog («Salva come PDF»).
    if cmd == "print"
        && let Some(p) = out.as_str()
    {
        use tauri_plugin_opener::OpenerExt;
        let _ = handle.opener().open_path(p, None::<&str>);
    }
    Ok(out)
}

/// `sat_runner` ships next to the app's program (Tauri `externalBin`).
fn sat_runner() -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    let p = exe.parent()?.join(format!("sat_runner{}", std::env::consts::EXE_SUFFIX));
    p.is_file().then_some(p)
}

/// A crash of the backend leaves a line in `campanella.log` (macOS: ~/Library/Logs/
/// app.campanella.desktop), with the start of each session: something to send when the app does
/// not work on someone's computer.
fn log_to_file(dir: Option<PathBuf>) {
    let Some(dir) = dir else { return };
    if std::fs::create_dir_all(&dir).is_err() {
        return;
    }
    let file = dir.join("campanella.log");
    let write = move |line: &str| {
        use std::io::Write;
        if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(&file) {
            let _ = writeln!(f, "{line}");
        }
    };
    let secs = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs());
    write(&format!("avvio {} (unix {secs}), {} {}, sat_runner: {:?}", env!("CARGO_PKG_VERSION"), std::env::consts::OS, std::env::consts::ARCH, sat_runner()));
    let previous = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        write(&format!("errore: {info}"));
        previous(info);
    }));
}

pub fn run() {
    // Development only: the OpenRouter key can come from a `.env` file (OPENROUTER_API_KEY) in
    // the project folder. The released app reads the key from the keychain only.
    #[cfg(debug_assertions)]
    let _ = dotenvy::dotenv();
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            log_to_file(app.path().app_log_dir().ok());
            let work_dir = app.path().app_cache_dir().unwrap_or_else(|_| std::env::temp_dir()).join("solver");
            let mut config = Config::new(sat_runner(), work_dir, &app.package_info().version.to_string());
            config.secrets = Arc::new(secrets::Keychain::default());
            let state = App::new(config);
            // Start-up check (CI, under Xvfb): the app starts, finds sat_runner and it works.
            if std::env::var_os("CAMPANELLA_SMOKE").is_some() {
                let r = state.call("engine_check", &Value::Null).unwrap_or_default();
                println!("campanella-smoke {r}");
                std::process::exit(if r["engine"] == "cp-sat" && r["ok"] == true { 0 } else { 1 });
            }
            app.manage(state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![call])
        .build(tauri::generate_context!())
        .expect("avvio di Campanella");
    app.run(|handle, event| {
        // Quitting during a generation: stop the solver, so no program is left running.
        if let RunEvent::Exit = event {
            let _ = handle.state::<App>().call("generate_cancel", &Value::Null);
            std::thread::sleep(std::time::Duration::from_millis(200));
        }
    });
}
