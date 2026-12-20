//! One SQLite file per institute (chosen by the user, easy to copy for a backup): its school
//! years, each with its data (`Problem` as JSON), its drafts and its final timetable.
//!
//! Versions: earlier final timetables of a year (before a mid-year change), each with the data
//! it was made for, read only.
//!
//! Drafts keep only the timetable: warnings are worked out again on reading, so they follow
//! later changes to the data.
use std::path::{Path, PathBuf};

use orario_core::model::{Problem, Timetable};
use rusqlite::{Connection, OptionalExtension, params};
use serde::Serialize;

use crate::err;
use crate::error::Result;

const APP: &str = "campanella";
const SCHEMA: i64 = 2;
const VERSIONS: &str = "CREATE TABLE versions (
  id INTEGER PRIMARY KEY, year INTEGER NOT NULL REFERENCES years(id) ON DELETE CASCADE,
  created TEXT NOT NULL DEFAULT (datetime('now')), note TEXT NOT NULL,
  problem TEXT NOT NULL, timetable TEXT NOT NULL);";

pub struct Store {
    pub path: PathBuf,
    db: Connection,
}

#[derive(Debug, Clone, Serialize)]
pub struct YearRow {
    pub id: i64,
    pub name: String,
    pub drafts: i64,
    #[serde(rename = "hasFinal")]
    pub has_final: bool,
    pub versions: i64,
}

#[derive(Debug, Clone)]
pub struct Version {
    pub id: i64,
    pub year: i64,
    pub created: String,
    pub note: String,
    pub problem: Problem,
    pub timetable: Timetable,
}

#[derive(Debug, Clone)]
pub struct DraftRow {
    pub id: i64,
    pub year: i64,
    pub created: String,
    pub engine: String,
    pub seed: i64,
    pub millis: i64,
    pub timetable: Timetable,
}

impl Store {
    /// A new institute file; fails if the file exists.
    pub fn create(path: &Path, name: &str) -> Result<Store> {
        if path.exists() {
            return Err(err!("il file {} esiste già", "the file {} already exists", path.display()));
        }
        let db = Connection::open(path)?;
        db.execute_batch(
            "PRAGMA foreign_keys = ON;
             CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
             CREATE TABLE years (
               id INTEGER PRIMARY KEY, name TEXT NOT NULL, problem TEXT NOT NULL,
               final TEXT, final_draft INTEGER, created TEXT NOT NULL DEFAULT (datetime('now')));
             CREATE TABLE drafts (
               id INTEGER PRIMARY KEY, year INTEGER NOT NULL REFERENCES years(id) ON DELETE CASCADE,
               created TEXT NOT NULL DEFAULT (datetime('now')), engine TEXT NOT NULL,
               seed INTEGER NOT NULL, millis INTEGER NOT NULL, timetable TEXT NOT NULL);",
        )?;
        db.execute_batch(VERSIONS)?;
        let s = Store { path: path.to_path_buf(), db };
        s.set_meta("app", APP)?;
        s.set_meta("schema", &SCHEMA.to_string())?;
        s.set_meta("name", name.trim())?;
        Ok(s)
    }

    pub fn open(path: &Path) -> Result<Store> {
        if !path.is_file() {
            return Err(err!("il file {} non esiste", "the file {} does not exist", path.display()));
        }
        let db = Connection::open(path)?;
        let ours = |db: &Connection| -> Option<(String, i64)> {
            let app: String = db.query_row("SELECT value FROM meta WHERE key = 'app'", [], |r| r.get(0)).ok()?;
            let schema: String = db.query_row("SELECT value FROM meta WHERE key = 'schema'", [], |r| r.get(0)).ok()?;
            Some((app, schema.parse().ok()?))
        };
        match ours(&db) {
            Some((app, schema)) if app == APP && schema <= SCHEMA => {}
            Some((app, _)) if app == APP => return Err(err!("il file è di una versione più nuova di Campanella: aggiorna l'app", "the file is from a newer version of Campanella: update the app")),
            _ => return Err(err!("{} non è un archivio di Campanella", "{} is not a Campanella file", path.display())),
        }
        db.execute_batch("PRAGMA foreign_keys = ON;")?;
        let s = Store { path: path.to_path_buf(), db };
        s.migrate()?;
        Ok(s)
    }

    /// Files of older versions of the app, brought up to date.
    fn migrate(&self) -> Result<()> {
        let schema: i64 = self.db.query_row("SELECT value FROM meta WHERE key = 'schema'", [], |r| r.get::<_, String>(0))?.parse().unwrap_or(1);
        if schema < 2 {
            self.db.execute_batch(VERSIONS)?;
        }
        if schema < SCHEMA {
            self.set_meta("schema", &SCHEMA.to_string())?;
        }
        Ok(())
    }

    fn set_meta(&self, key: &str, value: &str) -> Result<()> {
        self.db.execute("INSERT INTO meta (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value", params![key, value])?;
        Ok(())
    }

    /// Now, as SQLite writes times ("2026-12-20 03:04:05", UTC).
    pub fn now(&self) -> Result<String> {
        Ok(self.db.query_row("SELECT datetime('now')", [], |r| r.get(0))?)
    }

    pub fn name(&self) -> Result<String> {
        Ok(self.db.query_row("SELECT value FROM meta WHERE key = 'name'", [], |r| r.get(0))?)
    }

    pub fn rename(&self, name: &str) -> Result<()> {
        self.set_meta("name", name.trim())
    }

    pub fn years(&self) -> Result<Vec<YearRow>> {
        let mut st = self.db.prepare("SELECT id, name, (SELECT count(*) FROM drafts d WHERE d.year = y.id), final IS NOT NULL, (SELECT count(*) FROM versions v WHERE v.year = y.id) FROM years y ORDER BY name DESC, id DESC")?;
        let rows = st.query_map([], |r| Ok(YearRow { id: r.get(0)?, name: r.get(1)?, drafts: r.get(2)?, has_final: r.get(3)?, versions: r.get(4)? }))?;
        Ok(rows.collect::<rusqlite::Result<_>>()?)
    }

    pub fn add_year(&self, name: &str, problem: &Problem) -> Result<i64> {
        self.add_year_at(name, problem, None)
    }

    /// As `add_year`, with the creation time of a backup.
    pub fn add_year_at(&self, name: &str, problem: &Problem, created: Option<&str>) -> Result<i64> {
        let name = name.trim();
        if name.is_empty() {
            return Err(err!("manca il nome dell'anno scolastico", "the school year needs a name"));
        }
        if self.db.query_row("SELECT 1 FROM years WHERE name = ?1", [name], |_| Ok(())).optional()?.is_some() {
            return Err(err!("l'anno scolastico «{}» esiste già", "the school year “{}” already exists", name));
        }
        self.db.execute("INSERT INTO years (name, problem, created) VALUES (?1, ?2, coalesce(?3, datetime('now')))", params![name, serde_json::to_string(problem)?, created])?;
        Ok(self.db.last_insert_rowid())
    }

    pub fn rename_year(&self, id: i64, name: &str) -> Result<()> {
        let name = name.trim();
        if name.is_empty() {
            return Err(err!("manca il nome dell'anno scolastico", "the school year needs a name"));
        }
        if self.db.query_row("SELECT 1 FROM years WHERE name = ?1 AND id <> ?2", params![name, id], |_| Ok(())).optional()?.is_some() {
            return Err(err!("l'anno scolastico «{}» esiste già", "the school year “{}” already exists", name));
        }
        self.changed(self.db.execute("UPDATE years SET name = ?1 WHERE id = ?2", params![name, id])?)
    }

    pub fn delete_year(&self, id: i64) -> Result<()> {
        self.changed(self.db.execute("DELETE FROM years WHERE id = ?1", [id])?)
    }

    fn changed(&self, rows: usize) -> Result<()> {
        if rows == 0 { Err(err!("elemento non trovato (forse già eliminato)", "item not found (perhaps already deleted)")) } else { Ok(()) }
    }

    /// Name, data, final timetable and the draft it came from.
    pub fn year(&self, id: i64) -> Result<(String, Problem, Option<Timetable>, Option<i64>)> {
        let row: Option<(String, String, Option<String>, Option<i64>)> = self.db.query_row("SELECT name, problem, final, final_draft FROM years WHERE id = ?1", [id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?))).optional()?;
        let (name, problem, fin, draft) = row.ok_or_else(|| err!("anno scolastico non trovato", "school year not found"))?;
        let fin = fin.map(|f| serde_json::from_str(&f)).transpose()?;
        Ok((name, serde_json::from_str(&problem)?, fin, draft))
    }

    pub fn save_problem(&self, id: i64, problem: &Problem) -> Result<()> {
        self.changed(self.db.execute("UPDATE years SET problem = ?1 WHERE id = ?2", params![serde_json::to_string(problem)?, id])?)
    }

    pub fn set_final(&self, year: i64, timetable: Option<&Timetable>, draft: Option<i64>) -> Result<()> {
        let json = timetable.map(serde_json::to_string).transpose()?;
        self.changed(self.db.execute("UPDATE years SET final = ?1, final_draft = ?2 WHERE id = ?3", params![json, draft, year])?)
    }

    pub fn add_draft(&self, year: i64, engine: &str, seed: u64, millis: u128, timetable: &Timetable) -> Result<i64> {
        self.add_draft_at(year, engine, seed, millis, timetable, None)
    }

    pub fn add_draft_at(&self, year: i64, engine: &str, seed: u64, millis: u128, timetable: &Timetable, created: Option<&str>) -> Result<i64> {
        self.db.execute(
            "INSERT INTO drafts (year, engine, seed, millis, timetable, created) VALUES (?1, ?2, ?3, ?4, ?5, coalesce(?6, datetime('now')))",
            params![year, engine, seed as i64, millis as i64, serde_json::to_string(timetable)?, created],
        )?;
        Ok(self.db.last_insert_rowid())
    }

    pub fn year_created(&self, id: i64) -> Result<String> {
        Ok(self.db.query_row("SELECT created FROM years WHERE id = ?1", [id], |r| r.get(0))?)
    }

    // ---------- versions ----------

    pub fn add_version(&self, year: i64, note: &str, problem: &Problem, timetable: &Timetable, created: Option<&str>) -> Result<i64> {
        self.db.execute(
            "INSERT INTO versions (year, note, problem, timetable, created) VALUES (?1, ?2, ?3, ?4, coalesce(?5, datetime('now')))",
            params![year, note.trim(), serde_json::to_string(problem)?, serde_json::to_string(timetable)?, created],
        )?;
        Ok(self.db.last_insert_rowid())
    }

    /// The versions of a year, newest first.
    pub fn versions(&self, year: i64) -> Result<Vec<Version>> {
        let mut st = self.db.prepare("SELECT id FROM versions WHERE year = ?1 ORDER BY id DESC")?;
        let ids: Vec<i64> = st.query_map([year], |r| r.get(0))?.collect::<rusqlite::Result<_>>()?;
        ids.into_iter().map(|id| self.version(id)).collect()
    }

    pub fn version(&self, id: i64) -> Result<Version> {
        let row: Option<(i64, String, String, String, String)> =
            self.db.query_row("SELECT year, created, note, problem, timetable FROM versions WHERE id = ?1", [id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?))).optional()?;
        let (year, created, note, problem, timetable) = row.ok_or_else(|| err!("versione non trovata", "version not found"))?;
        Ok(Version { id, year, created, note, problem: serde_json::from_str(&problem)?, timetable: serde_json::from_str(&timetable)? })
    }

    pub fn delete_version(&self, id: i64) -> Result<()> {
        self.changed(self.db.execute("DELETE FROM versions WHERE id = ?1", [id])?)
    }

    pub fn drafts(&self, year: i64) -> Result<Vec<DraftRow>> {
        let mut st = self.db.prepare("SELECT id, year, created, engine, seed, millis, timetable FROM drafts WHERE year = ?1 ORDER BY id")?;
        let rows = st.query_map([year], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get::<_, String>(6)?)))?;
        let mut out = Vec::new();
        for row in rows {
            let (id, year, created, engine, seed, millis, json) = row?;
            out.push(DraftRow { id, year, created, engine, seed, millis, timetable: serde_json::from_str(&json)? });
        }
        Ok(out)
    }

    pub fn draft(&self, id: i64) -> Result<DraftRow> {
        let row: Option<(i64, i64, String, String, i64, i64, String)> =
            self.db.query_row("SELECT id, year, created, engine, seed, millis, timetable FROM drafts WHERE id = ?1", [id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?))).optional()?;
        let (id, year, created, engine, seed, millis, json) = row.ok_or_else(|| err!("bozza non trovata", "draft not found"))?;
        Ok(DraftRow { id, year, created, engine, seed, millis, timetable: serde_json::from_str(&json)? })
    }

    pub fn delete_draft(&self, id: i64) -> Result<()> {
        self.changed(self.db.execute("DELETE FROM drafts WHERE id = ?1", [id])?)
    }
}
