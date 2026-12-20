//! Campanella's backend without Tauri: the institute file and the commands of the interface.
//! The Tauri app (`src-tauri`) and the server of the use-case tests (`campanella-e2e`) are thin
//! layers over `api::App::call`.
pub mod ai;
pub mod api;
pub mod backup;
pub mod agents;
pub mod assistant;
pub mod compare;
pub mod error;
pub mod remedies;
pub mod store;
