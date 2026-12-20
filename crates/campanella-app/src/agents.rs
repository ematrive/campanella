//! The AI agents installed on the computer (Claude Code, OpenAI Codex, Google Antigravity CLI),
//! used in OpenRouter's place with the user's own plan. Each request becomes one run of the agent
//! without its interface: the instructions and the data go in, a JSON answer comes out. The agent
//! runs in an empty temporary folder (it sees none of the user's files), with its tools off where
//! the agent allows it; names of teachers are already codes, as for OpenRouter.
//!
//! Apps started from the Dock or the Start menu do not get the PATH of the user's shell, where
//! these agents usually are: they are looked for in PATH, in the PATH of the login shell (macOS,
//! Linux) and in the folders where their installers put them.
use std::ffi::OsString;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::OnceLock;
use std::time::{Duration, Instant};

use serde::Serialize;
use serde_json::{Value, json};

use crate::err;
use crate::error::{Error, Result};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Claude,
    Codex,
    Agy,
}

pub const ALL: [Kind; 3] = [Kind::Claude, Kind::Codex, Kind::Agy];

/// How long one answer may take.
const TIMEOUT: Duration = Duration::from_secs(240);
/// On Windows a command line holds about 32 000 characters: longer prompts go to Antigravity
/// (which takes the prompt as an argument) in a file of the folder.
const LONG: usize = 24_000;

impl Kind {
    pub fn id(self) -> &'static str {
        match self {
            Kind::Claude => "claude",
            Kind::Codex => "codex",
            Kind::Agy => "agy",
        }
    }
    pub fn name(self) -> &'static str {
        match self {
            Kind::Claude => "Claude Code",
            Kind::Codex => "Codex",
            Kind::Agy => "Antigravity CLI",
        }
    }
    pub fn from_id(id: &str) -> Option<Kind> {
        ALL.into_iter().find(|k| k.id() == id)
    }
    /// Where to install it (shown when it is missing).
    pub fn site(self) -> &'static str {
        match self {
            Kind::Claude => "https://code.claude.com/docs/en/setup",
            Kind::Codex => "https://developers.openai.com/codex/cli",
            Kind::Agy => "https://antigravity.google/docs/cli",
        }
    }
}

/// The folders where programs are looked for: PATH, the login shell's PATH, the installers'
/// usual folders (found once).
fn search_path() -> &'static Vec<PathBuf> {
    static PATHS: OnceLock<Vec<PathBuf>> = OnceLock::new();
    PATHS.get_or_init(|| {
        let mut dirs: Vec<PathBuf> = std::env::var_os("PATH").map(|p| std::env::split_paths(&p).collect()).unwrap_or_default();
        if let Some(shell) = std::env::var_os("SHELL").filter(|_| cfg!(unix)) {
            if let Some(out) = run_quiet(Command::new(shell).args(["-l", "-c", "printf %s \"$PATH\""]), Duration::from_secs(5)) {
                dirs.extend(std::env::split_paths(&OsString::from(out.trim())));
            }
        }
        let home = std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE")).map(PathBuf::from);
        if let Some(h) = &home {
            for d in [".local/bin", ".claude/local", ".npm-global/bin", ".bun/bin", ".volta/bin", ".cargo/bin", "bin"] {
                dirs.push(h.join(d));
            }
            // Node installed with nvm: every version.
            if let Ok(rd) = std::fs::read_dir(h.join(".nvm").join("versions").join("node")) {
                dirs.extend(rd.flatten().map(|e| e.path().join("bin")));
            }
        }
        for d in ["/opt/homebrew/bin", "/usr/local/bin"] {
            dirs.push(PathBuf::from(d));
        }
        if let Some(a) = std::env::var_os("APPDATA") {
            dirs.push(PathBuf::from(a).join("npm"));
        }
        if let Some(l) = std::env::var_os("LOCALAPPDATA") {
            dirs.push(PathBuf::from(l).join("Programs").join("Antigravity CLI"));
        }
        let mut seen = std::collections::HashSet::new();
        dirs.retain(|d| !d.as_os_str().is_empty() && seen.insert(d.clone()));
        dirs
    })
}

/// The program `kind`, if installed (`overrides`: fixed paths, for the tests).
pub fn find(kind: Kind, overrides: Option<&[(String, PathBuf)]>) -> Option<PathBuf> {
    if let Some(o) = overrides {
        return o.iter().find(|(k, _)| k == kind.id()).map(|(_, p)| p.clone());
    }
    let names: Vec<String> = if cfg!(windows) { ["exe", "cmd", "bat"].iter().map(|e| format!("{}.{e}", kind.id())).collect() } else { vec![kind.id().to_string()] };
    search_path().iter().flat_map(|d| names.iter().map(move |n| d.join(n))).find(|p| p.is_file())
}

#[derive(Debug, Clone, Serialize)]
pub struct Found {
    pub kind: Kind,
    pub name: &'static str,
    pub site: &'static str,
    pub path: Option<PathBuf>,
    pub version: Option<String>,
}

/// The three agents, installed or not, with their version.
pub fn list(overrides: Option<&[(String, PathBuf)]>) -> Vec<Found> {
    ALL.into_iter()
        .map(|kind| {
            let path = find(kind, overrides);
            let version = path.as_ref().and_then(|p| run_quiet(command(p).arg("--version"), Duration::from_secs(15))).and_then(|v| v.lines().find(|l| !l.trim().is_empty()).map(|l| l.trim().chars().take(60).collect()));
            Found { kind, name: kind.name(), site: kind.site(), path, version }
        })
        .collect()
}

/// A command for `program`, with the folders of `search_path` in its PATH (an agent installed
/// with npm needs `node`, which a Dock app would not find).
fn command(program: &Path) -> Command {
    let mut c = Command::new(program);
    let mut dirs: Vec<PathBuf> = program.parent().map(|d| vec![d.to_path_buf()]).unwrap_or_default();
    dirs.extend(search_path().iter().cloned());
    if let Ok(p) = std::env::join_paths(dirs) {
        c.env("PATH", p);
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        // No console window over the app.
        c.creation_flags(0x0800_0000);
    }
    c
}

/// Runs a short command and returns what it printed, or nothing on error or timeout.
fn run_quiet(c: &mut Command, limit: Duration) -> Option<String> {
    let out = run(c, None, limit).ok()?;
    out.0.then_some(out.1)
}

/// Runs `c` with `input` on its stdin: (success, stdout, stderr). Killed after `limit`.
fn run(c: &mut Command, input: Option<&str>, limit: Duration) -> std::io::Result<(bool, String, String)> {
    let mut child = c.stdin(if input.is_some() { Stdio::piped() } else { Stdio::null() }).stdout(Stdio::piped()).stderr(Stdio::piped()).spawn()?;
    if let (Some(text), Some(mut stdin)) = (input, child.stdin.take()) {
        let text = text.to_string();
        std::thread::spawn(move || {
            let _ = stdin.write_all(text.as_bytes());
        });
    }
    let pipe = |r: Option<Box<dyn Read + Send>>| {
        std::thread::spawn(move || {
            let mut s = String::new();
            if let Some(mut r) = r {
                let _ = r.read_to_string(&mut s);
            }
            s
        })
    };
    let out = pipe(child.stdout.take().map(|s| Box::new(s) as Box<dyn Read + Send>));
    let errs = pipe(child.stderr.take().map(|s| Box::new(s) as Box<dyn Read + Send>));
    let start = Instant::now();
    loop {
        if let Some(s) = child.try_wait()? {
            return Ok((s.success(), out.join().unwrap_or_default(), errs.join().unwrap_or_default()));
        }
        if start.elapsed() > limit {
            // The readers are left behind: a process started by the agent (node behind an npm
            // shim) may keep the pipes open after the agent is killed.
            let _ = child.kill();
            let _ = child.wait();
            return Err(std::io::Error::new(std::io::ErrorKind::TimedOut, "timeout"));
        }
        std::thread::sleep(Duration::from_millis(50));
    }
}

/// The instructions, the data and the schema of the answer, as one text: the agents have no
/// separate system message here.
pub fn prompt(body: &Value) -> String {
    let message = |role: &str| body["messages"].as_array().into_iter().flatten().find(|m| m["role"] == role).and_then(|m| m["content"].as_str()).unwrap_or_default().to_string();
    let schema = body.pointer("/response_format/json_schema/schema").cloned().unwrap_or(json!({}));
    format!(
        "{}\n\n---\n\n{}\n\n---\n\nRispondi solo con un oggetto JSON secondo questo schema, senza altro testo e senza usare strumenti:\n{}",
        message("system"),
        message("user"),
        serde_json::to_string(&schema).unwrap_or_default()
    )
}

/// The schema of the answer, with the request's name as its title (the tests' fake agent tells
/// the requests apart by it).
fn schema(body: &Value) -> Value {
    let mut s = body.pointer("/response_format/json_schema/schema").cloned().unwrap_or(json!({ "type": "object" }));
    if let (Some(o), Some(name)) = (s.as_object_mut(), body.pointer("/response_format/json_schema/name").and_then(Value::as_str)) {
        o.insert("title".into(), json!(name));
    }
    s
}

/// The arguments for one run (`dir`: the empty folder, with `schema.json` in it; `prompt`: the
/// text, given as an argument only to Antigravity, which has no other way).
pub fn args(kind: Kind, dir: &Path, prompt: &str) -> Vec<OsString> {
    let schema_file = dir.join("schema.json");
    let mut a: Vec<OsString> = Vec::new();
    let mut push = |s: &str| a.push(s.into());
    match kind {
        Kind::Claude => {
            for s in ["-p", "--output-format", "json", "--json-schema"] {
                push(s);
            }
            a.push(std::fs::read_to_string(&schema_file).unwrap_or_default().into());
            for s in ["--tools", "", "--no-session-persistence", "--strict-mcp-config", "--system-prompt", "Rispondi solo in JSON, come chiede il testo che ricevi."] {
                a.push(s.into());
            }
        }
        Kind::Codex => {
            for s in ["exec", "--skip-git-repo-check", "--sandbox", "read-only", "--ephemeral", "-o"] {
                push(s);
            }
            a.push(dir.join("risposta.json").into_os_string());
            a.push("-".into());
        }
        Kind::Agy => {
            push("-p");
            if cfg!(windows) && prompt.len() > LONG {
                push("Leggi il file richiesta.md in questa cartella e fai quello che chiede.");
            } else {
                push(prompt);
            }
            for s in ["--sandbox", "--output-format", "json", "--json-schema"] {
                a.push(s.into());
            }
            a.push(schema_file.into_os_string());
        }
    }
    a
}

/// Sends an OpenRouter-style request (`body`) to the agent at `program` and returns the JSON
/// answer.
pub fn complete(kind: Kind, program: &Path, body: &Value) -> Result<Value> {
    let dir = Scratch::new().map_err(|e| err!("cartella temporanea: {}", "temporary folder: {}", e))?;
    let text = prompt(body);
    std::fs::write(dir.path().join("schema.json"), serde_json::to_string(&schema(body)).unwrap_or_default()).map_err(|e| err!("cartella temporanea: {}", "temporary folder: {}", e))?;
    if kind == Kind::Agy && cfg!(windows) && text.len() > LONG {
        std::fs::write(dir.path().join("richiesta.md"), &text).map_err(|e| err!("cartella temporanea: {}", "temporary folder: {}", e))?;
    }
    let mut c = command(program);
    c.args(args(kind, dir.path(), &text)).current_dir(dir.path());
    let input = (kind != Kind::Agy).then_some(text.as_str());
    let (ok, out, errs) = run(&mut c, input, TIMEOUT).map_err(|e| {
        if e.kind() == std::io::ErrorKind::TimedOut {
            err!("{} non ha risposto in tempo", "{} did not answer in time", kind.name())
        } else {
            err!("non riesco ad avviare {}: {}", "cannot start {}: {}", kind.name(), e)
        }
    })?;
    let failed = |detail: &str| {
        // The reason is at the end (agents print their progress first): the last error line, or
        // the last lines.
        let lines: Vec<&str> = detail.lines().map(str::trim).filter(|l| !l.is_empty()).collect();
        let detail = match lines.iter().rev().find(|l| l.starts_with("ERROR") || l.starts_with("Error") || l.starts_with("error")) {
            Some(l) => l.to_string(),
            None => lines[lines.len().saturating_sub(3)..].join(" "),
        };
        let detail: String = detail.chars().rev().take(300).collect::<Vec<_>>().into_iter().rev().collect();
        let login = ["login", "log in", "auth", "credential", "sign in", "401", "unauthorized"].iter().any(|w| detail.to_lowercase().contains(w));
        if login {
            err!("{} chiede di accedere: aprilo una volta nel terminale ({})", "{} asks you to sign in: open it once in the terminal ({})", kind.name(), detail)
        } else {
            err!("{}: {}", "{}: {}", kind.name(), if detail.is_empty() { "errore senza messaggio" } else { &detail })
        }
    };
    match kind {
        Kind::Claude | Kind::Agy => {
            let envelope: Value = serde_json::from_str(out.trim()).map_err(|_| failed(if errs.trim().is_empty() { &out } else { &errs }))?;
            let error = envelope["is_error"].as_bool() == Some(true) || envelope.get("error").is_some_and(|e| !e.is_null()) || envelope["status"].as_str().is_some_and(|s| s != "SUCCESS");
            if error || !ok {
                let msg = envelope["error"].as_str().or(envelope.pointer("/error/message").and_then(Value::as_str)).or(envelope["result"].as_str()).unwrap_or(&errs);
                return Err(failed(msg));
            }
            if let Some(v) = envelope.get("structured_output").filter(|v| v.is_object()) {
                return Ok(v.clone());
            }
            parse(envelope["result"].as_str().or(envelope["response"].as_str()).unwrap_or_default())
        }
        Kind::Codex => {
            if !ok {
                return Err(failed(&errs));
            }
            let last = std::fs::read_to_string(dir.path().join("risposta.json")).unwrap_or(out);
            parse(&last)
        }
    }
}

/// An empty folder of its own for one run, removed afterwards.
struct Scratch(PathBuf);

impl Scratch {
    fn new() -> std::io::Result<Scratch> {
        static N: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
        let nanos = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.subsec_nanos());
        let dir = std::env::temp_dir().join(format!("campanella-ai-{}-{}-{nanos}", std::process::id(), N.fetch_add(1, std::sync::atomic::Ordering::Relaxed)));
        std::fs::create_dir_all(&dir)?;
        Ok(Scratch(dir))
    }
    fn path(&self) -> &Path {
        &self.0
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

/// A JSON object in a text (with or without a ```json fence).
fn parse(text: &str) -> Result<Value> {
    let t = text.trim().trim_start_matches("```json").trim_start_matches("```").trim_end_matches("```").trim();
    let t = match (t.find('{'), t.rfind('}')) {
        (Some(a), Some(b)) if a < b => &t[a..=b],
        _ => t,
    };
    serde_json::from_str(t).map_err(|_| Error { it: "l'agente non ha risposto in JSON".into(), en: "the agent did not answer in JSON".into() })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn body() -> Value {
        json!({
            "messages": [{ "role": "system", "content": "Istruzioni." }, { "role": "user", "content": "Dati di D1." }],
            "response_format": { "json_schema": { "name": "regole", "schema": { "type": "object", "properties": { "rules": { "type": "array" } } } } }
        })
    }

    #[test]
    fn the_prompt_has_instructions_data_and_schema() {
        let p = prompt(&body());
        assert!(p.starts_with("Istruzioni.") && p.contains("Dati di D1.") && p.contains("\"rules\""), "{p}");
        assert_eq!(schema(&body())["title"], "regole");
    }

    #[test]
    fn arguments_of_each_agent() {
        let dir = Scratch::new().unwrap();
        std::fs::write(dir.path().join("schema.json"), "{\"type\":\"object\"}").unwrap();
        let s = |k| args(k, dir.path(), "testo").into_iter().map(|a| a.to_string_lossy().into_owned()).collect::<Vec<_>>();
        let claude = s(Kind::Claude);
        assert_eq!(&claude[..5], ["-p", "--output-format", "json", "--json-schema", "{\"type\":\"object\"}"]);
        assert!(claude.windows(2).any(|w| w[0] == "--tools" && w[1].is_empty()));
        let codex = s(Kind::Codex);
        assert_eq!(codex[0], "exec");
        assert!(codex.windows(2).any(|w| w[0] == "--sandbox" && w[1] == "read-only"));
        assert_eq!(codex.last().unwrap(), "-");
        let agy = s(Kind::Agy);
        assert_eq!(&agy[..2], ["-p", "testo"]);
        assert!(agy.last().unwrap().ends_with("schema.json"));
        let long = args(Kind::Agy, dir.path(), &"x".repeat(LONG + 1));
        assert_eq!(long[1].to_string_lossy().contains("richiesta.md"), cfg!(windows));
        assert!(agy.contains(&"--sandbox".to_string()));
    }

    #[test]
    fn answers_in_text_are_read() {
        assert_eq!(parse("Ecco:\n```json\n{\"a\": 1}\n```").unwrap(), json!({ "a": 1 }));
        assert!(parse("niente").is_err());
    }

    /// A fake Claude Code (a shell script): the answer comes from `structured_output`, an error
    /// from `result`.
    #[cfg(unix)]
    #[test]
    fn a_fake_agent_answers() {
        use std::os::unix::fs::PermissionsExt;
        let dir = Scratch::new().unwrap();
        let fake = dir.path().join("claude");
        std::fs::write(&fake, "#!/bin/sh\ncat > /dev/null\nif [ -f schema.json ]; then echo '{\"type\":\"result\",\"is_error\":false,\"result\":\"\",\"structured_output\":{\"rules\":[]}}'; else echo '{\"is_error\":true,\"result\":\"Please run /login\"}'; exit 1; fi\n").unwrap();
        std::fs::set_permissions(&fake, std::fs::Permissions::from_mode(0o755)).unwrap();
        assert_eq!(complete(Kind::Claude, &fake, &body()).unwrap(), json!({ "rules": [] }));
        let broken = dir.path().join("rotto");
        std::fs::write(&broken, "#!/bin/sh\ncat > /dev/null\necho '{\"is_error\":true,\"result\":\"Please run /login\"}'\nexit 1\n").unwrap();
        std::fs::set_permissions(&broken, std::fs::Permissions::from_mode(0o755)).unwrap();
        let e = complete(Kind::Claude, &broken, &body()).unwrap_err();
        assert!(e.it.contains("accedere") && e.it.contains("/login"), "{}", e.it);
        let overrides = vec![("claude".to_string(), fake.clone())];
        let found = list(Some(&overrides));
        assert_eq!(found[0].path.as_deref(), Some(fake.as_path()));
        assert!(found[1].path.is_none());
    }
}
