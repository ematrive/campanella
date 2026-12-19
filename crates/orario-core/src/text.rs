//! Messages for the user, in both interface languages.
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Text {
    pub it: String,
    pub en: String,
}

impl Text {
    pub fn new(it: impl Into<String>, en: impl Into<String>) -> Self {
        Text { it: it.into(), en: en.into() }
    }
}

pub const DAY_IT: [&str; 6] = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
pub const DAY_EN: [&str; 6] = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

pub fn hhmm(m: u16) -> String {
    format!("{}:{:02}", m / 60, m % 60)
}
