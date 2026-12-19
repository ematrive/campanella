//! Errors for the interface, in both languages: the interface shows the one in use.
use serde::Serialize;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct Error {
    pub it: String,
    pub en: String,
}

pub type Result<T> = std::result::Result<T, Error>;

/// `err!("file {} non trovato", "file {} not found", name)`.
#[macro_export]
macro_rules! err {
    ($it:literal, $en:literal $(,)?) => {
        $crate::error::Error { it: format!($it), en: format!($en) }
    };
    ($it:literal, $en:literal, $($arg:tt)+) => {
        $crate::error::Error { it: format!($it, $($arg)+), en: format!($en, $($arg)+) }
    };
}

impl From<rusqlite::Error> for Error {
    fn from(e: rusqlite::Error) -> Self {
        err!("archivio dell'istituto: {}", "institute file: {}", e)
    }
}

impl From<serde_json::Error> for Error {
    fn from(e: serde_json::Error) -> Self {
        err!("dati non validi: {}", "invalid data: {}", e)
    }
}

impl std::fmt::Display for Error {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.it)
    }
}
