pub mod jsonl_parser;
pub mod toml_parser;
pub mod zip_parser;

use thiserror::Error;

#[derive(Debug, Error)]
pub enum ParserError {
    #[error("TOML parse error: {0}")]
    TomlParse(String),
    #[error("JSONL parse error at line {line}: {message}")]
    JsonlParse { line: usize, message: String },
    #[error("ZIP error: {0}")]
    Zip(String),
    #[error("Path traversal detected: {0}")]
    PathTraversal(String),
    #[error("Missing required file: {0}")]
    MissingFile(String),
    #[error("IO error: {0}")]
    Io(String),
}
