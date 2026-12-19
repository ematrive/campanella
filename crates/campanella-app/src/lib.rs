//! Campanella's backend without Tauri: the institute file and the commands of the interface.
//! The Tauri app (`src-tauri`) and the server of the use-case tests (`campanella-e2e`) are thin
//! layers over `api::App::call`.
pub mod api;
pub mod error;
pub mod store;
