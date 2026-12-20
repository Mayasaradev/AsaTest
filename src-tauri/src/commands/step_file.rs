use crate::db::AppState;
use rusqlite::params;
use tauri::State;

/// Baca konten file step (materi .md atau soal .jsonl) dari disk.
#[tauri::command]
pub fn read_step_file(
    package_id: String,
    step_id: i64,
    state: State<AppState>,
) -> Result<String, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;

    let dir_path: String = conn
        .query_row(
            "SELECT dir_path FROM packages WHERE id = ?1",
            params![package_id],
            |row| row.get(0),
        )
        .map_err(|e| format!("package not found: {}", e))?;

    let file_path: String = conn
        .query_row(
            "SELECT file_path FROM steps WHERE id = ?1 AND package_id = ?2",
            params![step_id, package_id],
            |row| row.get(0),
        )
        .map_err(|e| format!("step not found: {}", e))?;

    let full = std::path::Path::new(&dir_path).join(&file_path);
    std::fs::read_to_string(&full).map_err(|e| format!("read failed: {}", e))
}
