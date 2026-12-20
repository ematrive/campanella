//! Backup of a whole institute in one JSON file (`.campanella-backup`): every school year with
//! its data, drafts, final timetable and earlier versions. Readable by later versions of the app
//! whatever happens to the SQLite schema, and restored into a new institute file.
use std::path::{Path, PathBuf};

use orario_core::model::{Problem, Timetable};
use serde::{Deserialize, Serialize};

use crate::err;
use crate::error::Result;
use crate::store::Store;

const KIND: &str = "campanella-backup";
const FORMAT: u32 = 1;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Backup {
    pub kind: String,
    pub format: u32,
    /// Version of the app that wrote it.
    pub app: String,
    pub created: String,
    pub name: String,
    pub years: Vec<BackupYear>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupYear {
    pub name: String,
    pub created: String,
    pub problem: Problem,
    pub drafts: Vec<BackupDraft>,
    #[serde(rename = "final")]
    pub fin: Option<Timetable>,
    /// Index in `drafts` of the draft the final timetable came from.
    #[serde(rename = "finalDraft")]
    pub final_draft: Option<usize>,
    #[serde(default)]
    pub versions: Vec<BackupVersion>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupDraft {
    pub created: String,
    pub engine: String,
    pub seed: u64,
    pub millis: u64,
    pub timetable: Timetable,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupVersion {
    pub created: String,
    pub note: String,
    pub problem: Problem,
    pub timetable: Timetable,
}

/// Now, as SQLite writes it ("2026-12-20 03:04:05", UTC).
fn now(s: &Store) -> Result<String> {
    s.now()
}

pub fn export(s: &Store, app_version: &str) -> Result<Backup> {
    let mut years = Vec::new();
    // Oldest first: restored in the same order.
    let mut rows = s.years()?;
    rows.sort_by_key(|y| y.id);
    for y in rows {
        let (name, problem, fin, fin_draft) = s.year(y.id)?;
        let drafts = s.drafts(y.id)?;
        let final_draft = fin_draft.and_then(|id| drafts.iter().position(|d| d.id == id));
        let drafts = drafts.into_iter().map(|d| BackupDraft { created: d.created, engine: d.engine, seed: d.seed as u64, millis: d.millis as u64, timetable: d.timetable }).collect();
        let mut versions: Vec<BackupVersion> = s.versions(y.id)?.into_iter().map(|v| BackupVersion { created: v.created, note: v.note, problem: v.problem, timetable: v.timetable }).collect();
        versions.reverse();
        years.push(BackupYear { name, created: s.year_created(y.id)?, problem, drafts, fin, final_draft, versions });
    }
    Ok(Backup { kind: KIND.into(), format: FORMAT, app: app_version.into(), created: now(s)?, name: s.name()?, years })
}

/// Writes the backup next to `path` and then renames it: a backup is never half written.
pub fn write(b: &Backup, path: &Path) -> Result<()> {
    let tmp = with_suffix(path, ".tmp");
    let json = serde_json::to_string_pretty(b)?;
    std::fs::write(&tmp, json).map_err(|e| err!("non riesco a scrivere {}: {}", "cannot write {}: {}", tmp.display(), e))?;
    std::fs::rename(&tmp, path).map_err(|e| err!("non riesco a scrivere {}: {}", "cannot write {}: {}", path.display(), e))
}

pub fn read(path: &Path) -> Result<Backup> {
    let bytes = std::fs::read(path).map_err(|e| err!("non riesco a leggere {}: {}", "cannot read {}: {}", path.display(), e))?;
    let text = String::from_utf8(bytes).map_err(|_| err!("{}: non è un backup di Campanella", "{}: not a Campanella backup", path.display()))?;
    parse(&text).map_err(|e| crate::error::Error { it: format!("{}: {}", path.display(), e.it), en: format!("{}: {}", path.display(), e.en) })
}

pub fn parse(text: &str) -> Result<Backup> {
    let v: serde_json::Value = serde_json::from_str(text).map_err(|_| err!("non è un backup di Campanella", "not a Campanella backup"))?;
    if v.get("kind").and_then(|k| k.as_str()) != Some(KIND) {
        return Err(err!("non è un backup di Campanella", "not a Campanella backup"));
    }
    if v.get("format").and_then(|f| f.as_u64()).unwrap_or(u64::MAX) > FORMAT as u64 {
        return Err(err!("il backup è di una versione più nuova di Campanella: aggiorna l'app", "the backup is from a newer version of Campanella: update the app"));
    }
    serde_json::from_value(v).map_err(|e| err!("backup danneggiato: {}", "damaged backup: {}", e))
}

/// A new institute file at `path` with everything in the backup. An existing file at `path` is
/// replaced only once the new one is complete.
pub fn restore(b: &Backup, path: &Path) -> Result<Store> {
    let tmp = with_suffix(path, ".ripristino");
    let _ = std::fs::remove_file(&tmp);
    let filled = (|| -> Result<()> {
        let s = Store::create(&tmp, &b.name)?;
        for y in &b.years {
            let id = s.add_year_at(&y.name, &y.problem, Some(&y.created))?;
            let mut ids = Vec::new();
            for d in &y.drafts {
                ids.push(s.add_draft_at(id, &d.engine, d.seed, d.millis as u128, &d.timetable, Some(&d.created))?);
            }
            if let Some(t) = &y.fin {
                s.set_final(id, Some(t), y.final_draft.and_then(|i| ids.get(i).copied()))?;
            }
            for v in &y.versions {
                s.add_version(id, &v.note, &v.problem, &v.timetable, Some(&v.created))?;
            }
        }
        Ok(())
    })();
    if let Err(e) = filled {
        let _ = std::fs::remove_file(&tmp);
        return Err(e);
    }
    std::fs::rename(&tmp, path).map_err(|e| err!("non riesco a scrivere {}: {}", "cannot write {}: {}", path.display(), e))?;
    Store::open(path)
}

fn with_suffix(path: &Path, suffix: &str) -> PathBuf {
    let mut s = path.as_os_str().to_owned();
    s.push(suffix);
    PathBuf::from(s)
}
