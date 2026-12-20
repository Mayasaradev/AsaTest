//! `asatest_core` — core logic for AsaTest.
//!
//! This crate is pure Rust, no Tauri/UI dependencies. Used by:
//! - `src-tauri`: native app (desktop + Android)
//! - `src-wasm`: PWA (compiled to WebAssembly)
//! - CLI tools / tests
//!
//! Modules:
//! - `models`: data structures (Package, Step, Question, Attempt)
//! - `parser`: TOML / JSONL / ZIP parsing
//! - `validator`: package + question validation
//! - `scoring`: Levenshtein-based short-answer scoring

pub mod models;
pub mod parser;
pub mod scoring;
pub mod validator;

// Re-exports untuk kemudahan pemakaian
pub use models::{Package, Question};
pub use parser::{jsonl_parser, toml_parser, zip_parser, ParserError};
pub use scoring::check_answer;
pub use validator::{validate_package, validate_question, ValidationError};
