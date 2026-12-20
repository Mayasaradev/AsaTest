use rusqlite::Connection;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum MigrationError {
    #[error("SQLite error: {0}")]
    Sqlite(#[from] rusqlite::Error),
}

const SCHEMA: &str = r#"
CREATE TABLE IF NOT EXISTS packages (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  deskripsi TEXT,
  versi TEXT NOT NULL,
  tipe TEXT NOT NULL,
  bahasa TEXT,
  tags_json TEXT,
  author_json TEXT,
  crypto_json TEXT,
  import_source TEXT NOT NULL,
  import_source_ref TEXT,
  readonly INTEGER DEFAULT 0,
  dir_path TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS steps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  package_id TEXT NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
  step_order INTEGER NOT NULL,
  jenis TEXT NOT NULL,
  title TEXT,
  file_path TEXT NOT NULL,
  folder_path TEXT,
  UNIQUE(package_id, step_order)
);

CREATE TABLE IF NOT EXISTS questions (
  id TEXT NOT NULL,
  package_id TEXT NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
  step_id INTEGER NOT NULL REFERENCES steps(id) ON DELETE CASCADE,
  order_idx INTEGER NOT NULL,
  type TEXT NOT NULL,
  bobot REAL DEFAULT 1.0,
  difficulty INTEGER,
  content_json TEXT NOT NULL,
  interaction_json TEXT,
  answer_json TEXT NOT NULL,
  explanation_json TEXT,
  tags_json TEXT,
  PRIMARY KEY (package_id, id)
);

CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  package_id TEXT NOT NULL,
  step_id INTEGER NOT NULL,
  package_title TEXT NOT NULL,
  step_title TEXT,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  score REAL,
  total REAL,
  percentage REAL,
  answers_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_steps_package ON steps(package_id);
CREATE INDEX IF NOT EXISTS idx_questions_package ON questions(package_id);
CREATE INDEX IF NOT EXISTS idx_questions_step ON questions(step_id);
CREATE INDEX IF NOT EXISTS idx_attempts_package ON attempts(package_id);
"#;

pub fn run(conn: &Connection) -> Result<(), MigrationError> {
    conn.execute_batch(SCHEMA)?;
    Ok(())
}
