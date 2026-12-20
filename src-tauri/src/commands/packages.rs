use crate::db::AppState;
use crate::models::PackageRow;
use rusqlite::params;
use tauri::State;

pub const SELECT_COLS: &str =
    "id, nama, deskripsi, versi, tipe, bahasa, tags_json, author_json, crypto_json, import_source, readonly, created_at, updated_at, dir_path";

pub fn map_row(row: &rusqlite::Row) -> rusqlite::Result<PackageRow> {
    Ok(PackageRow {
        id: row.get(0)?,
        nama: row.get(1)?,
        deskripsi: row.get(2)?,
        versi: row.get(3)?,
        tipe: row.get(4)?,
        bahasa: row.get(5)?,
        tags_json: row.get(6)?,
        author_json: row.get(7)?,
        crypto_json: row.get(8)?,
        import_source: row.get(9)?,
        readonly: row.get::<_, i64>(10)? != 0,
        created_at: row.get(11)?,
        updated_at: row.get(12)?,
        dir_path: row.get(13)?,
    })
}

#[tauri::command]
pub fn list_packages(state: State<AppState>) -> Result<Vec<PackageRow>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let sql = format!(
        "SELECT {} FROM packages ORDER BY updated_at DESC",
        SELECT_COLS
    );
    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], map_row)
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();
    Ok(rows)
}

#[tauri::command]
pub fn get_package(id: String, state: State<AppState>) -> Result<Option<PackageRow>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let sql = format!("SELECT {} FROM packages WHERE id = ?1", SELECT_COLS);
    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let row = stmt.query_row(params![id], map_row).ok();
    Ok(row)
}

#[tauri::command]
pub fn delete_package(id: String, state: State<AppState>) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM packages WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}
