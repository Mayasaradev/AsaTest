use crate::commands::backup::{backup_all, restore_backup};
use crate::commands::drive::{create_file, download_file, find_file, update_file};
use crate::commands::oauth::get_access_token;
use crate::db::AppState;
use jiff::Timestamp;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};

const SYNC_FILE_NAME: &str = "asatest-sync.zip";

#[derive(Debug, Serialize, Deserialize)]
pub struct SyncStatus {
    pub configured: bool,
    pub signed_in: bool,
    pub email: Option<String>,
    pub last_sync: Option<String>,
    pub signed_in_at: Option<String>,
}

#[tauri::command]
pub fn sync_status(state: State<AppState>) -> Result<SyncStatus, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let get = |key: &str| -> Option<String> {
        conn.query_row(
            "SELECT value FROM settings WHERE key = ?1",
            params![key],
            |row| row.get(0),
        )
        .ok()
    };
    let refresh = get("google_refresh_token");
    Ok(SyncStatus {
        configured: crate::commands::oauth::is_configured(),
        signed_in: refresh.is_some(),
        email: get("google_email"),
        last_sync: get("google_last_sync"),
        signed_in_at: get("google_signed_in_at"),
    })
}

fn record_last_sync(state: &State<AppState>) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let now = Timestamp::now().to_string();
    conn.execute(
        "INSERT INTO settings (key, value) VALUES ('google_last_sync', ?1)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![now],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Debug, Serialize)]
pub struct PushResult {
    pub bytes_uploaded: usize,
    pub action: String, // "created" or "updated"
}

/// Push current state (DB + packages) to Google Drive.
#[tauri::command]
pub async fn sync_push(app: AppHandle, state: State<'_, AppState>) -> Result<PushResult, String> {
    let token = get_access_token(&state).await?;

    // Build backup ZIP (reuses backup_all logic)
    let bytes = backup_all(app.clone(), state.clone())?;
    let size = bytes.len();

    // Check if file exists
    match find_file(&token, SYNC_FILE_NAME).await? {
        Some(f) => {
            update_file(&token, &f.id, bytes).await?;
            record_last_sync(&state)?;
            Ok(PushResult {
                bytes_uploaded: size,
                action: "updated".into(),
            })
        }
        None => {
            let _ = create_file(&token, SYNC_FILE_NAME, bytes).await?;
            record_last_sync(&state)?;
            Ok(PushResult {
                bytes_uploaded: size,
                action: "created".into(),
            })
        }
    }
}

#[derive(Debug, Serialize)]
pub struct PullResult {
    pub bytes_downloaded: usize,
}

/// Pull state from Google Drive and restore (replaces local).
#[tauri::command]
pub async fn sync_pull(app: AppHandle, state: State<'_, AppState>) -> Result<PullResult, String> {
    let token = get_access_token(&state).await?;
    let file = find_file(&token, SYNC_FILE_NAME)
        .await?
        .ok_or("Belum ada backup di Google Drive. Push dulu dari device ini.")?;

    let bytes = download_file(&token, &file.id).await?;
    let size = bytes.len();

    restore_backup(bytes, app.clone(), state.clone())?;
    record_last_sync(&state)?;

    Ok(PullResult {
        bytes_downloaded: size,
    })
}
