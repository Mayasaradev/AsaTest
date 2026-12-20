use crate::db::AppState;
use rusqlite::params;
use std::io::Write;
use tauri::{AppHandle, Manager, State};

#[derive(Debug, serde::Serialize)]
pub struct StorageInfo {
    pub db_size: u64,
    pub packages_size: u64,
    pub package_count: u32,
    pub attempt_count: u32,
}

fn dir_size(path: &std::path::Path) -> u64 {
    let mut total = 0u64;
    if let Ok(entries) = std::fs::read_dir(path) {
        for entry in entries.flatten() {
            let p = entry.path();
            if let Ok(meta) = entry.metadata() {
                if meta.is_file() {
                    total += meta.len();
                } else if meta.is_dir() {
                    total += dir_size(&p);
                }
            }
        }
    }
    total
}

#[tauri::command]
pub fn storage_info(app: AppHandle, state: State<AppState>) -> Result<StorageInfo, String> {
    let app_data = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let _db_path = app_data.join("asatest.db");
    let packages_dir = app_data.join("packages");

    let db_size = std::fs::metadata(&_db_path).map(|m| m.len()).unwrap_or(0);
    let packages_size = dir_size(&packages_dir);

    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let package_count: u32 = conn
        .query_row("SELECT COUNT(*) FROM packages", [], |r| r.get(0))
        .unwrap_or(0);
    let attempt_count: u32 = conn
        .query_row("SELECT COUNT(*) FROM attempts", [], |r| r.get(0))
        .unwrap_or(0);

    Ok(StorageInfo {
        db_size,
        packages_size,
        package_count,
        attempt_count,
    })
}

/// Create a backup ZIP containing DB snapshot + packages folder.
#[tauri::command]
pub fn backup_all(app: AppHandle, state: State<AppState>) -> Result<Vec<u8>, String> {
    let app_data = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let _db_path = app_data.join("asatest.db");
    let packages_dir = app_data.join("packages");

    let tmp = tempfile::tempdir().map_err(|e| e.to_string())?;
    let snapshot_db = tmp.path().join("asatest.db");

    // VACUUM INTO for atomic DB snapshot (safe while connection is open)
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let path_str = snapshot_db.to_string_lossy().to_string();
        conn.execute("VACUUM INTO ?1", params![path_str])
            .map_err(|e| format!("VACUUM INTO failed: {}", e))?;
    }

    // Build ZIP: asatest.db + packages/*
    let mut buf = Vec::new();
    {
        let mut writer = zip::ZipWriter::new(std::io::Cursor::new(&mut buf));
        let opts: zip::write::FileOptions<()> =
            zip::write::FileOptions::default().compression_method(zip::CompressionMethod::Deflated);

        // Add DB
        writer
            .start_file("asatest.db", opts)
            .map_err(|e| e.to_string())?;
        let db_bytes = std::fs::read(&snapshot_db).map_err(|e| e.to_string())?;
        writer.write_all(&db_bytes).map_err(|e| e.to_string())?;

        // Add packages folder recursively
        if packages_dir.exists() {
            add_dir(&packages_dir, &packages_dir, "packages", &mut writer, opts)?;
        }

        writer.finish().map_err(|e| e.to_string())?;
    }

    Ok(buf)
}

fn add_dir(
    root: &std::path::Path,
    current: &std::path::Path,
    prefix: &str,
    writer: &mut zip::ZipWriter<std::io::Cursor<&mut Vec<u8>>>,
    opts: zip::write::FileOptions<()>,
) -> Result<(), String> {
    for entry in std::fs::read_dir(current).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        let rel = format!("{}/{}", prefix, name);

        if entry.file_type().map_err(|e| e.to_string())?.is_dir() {
            add_dir(root, &path, &rel, writer, opts)?;
        } else {
            writer.start_file(&rel, opts).map_err(|e| e.to_string())?;
            let content = std::fs::read(&path).map_err(|e| e.to_string())?;
            writer.write_all(&content).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

/// Restore from a backup ZIP. Replaces current DB data + packages folder.
#[tauri::command]
pub fn restore_backup(
    bytes: Vec<u8>,
    app: AppHandle,
    state: State<AppState>,
) -> Result<(), String> {
    let tmp = tempfile::tempdir().map_err(|e| e.to_string())?;

    // Extract ZIP
    {
        let mut archive = zip::ZipArchive::new(std::io::Cursor::new(&bytes))
            .map_err(|e| format!("ZIP decode failed: {}", e))?;
        for i in 0..archive.len() {
            let mut file = archive.by_index(i).map_err(|e| e.to_string())?;
            let name = file.name().map_err(|e| e.to_string())?.to_string();
            if name.contains("..") || name.starts_with('/') {
                return Err(format!("Path traversal: {}", name));
            }
            let out_path = tmp.path().join(&name);
            if file.is_dir() {
                std::fs::create_dir_all(&out_path).map_err(|e| e.to_string())?;
                continue;
            }
            if let Some(parent) = out_path.parent() {
                std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
            }
            let mut buf = Vec::new();
            std::io::Read::read_to_end(&mut file, &mut buf).map_err(|e| e.to_string())?;
            std::fs::write(&out_path, buf).map_err(|e| e.to_string())?;
        }
    }

    let backup_db = tmp.path().join("asatest.db");
    if !backup_db.exists() {
        return Err("Backup tidak memiliki asatest.db".into());
    }

    // Attach + copy data
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let db_path_str = backup_db.to_string_lossy().to_string();
        conn.execute("ATTACH DATABASE ?1 AS backup_db", params![db_path_str])
            .map_err(|e| format!("ATTACH failed: {}", e))?;

        conn.execute_batch(
            "BEGIN;
             DELETE FROM attempts;
             DELETE FROM questions;
             DELETE FROM steps;
             DELETE FROM packages;
             DELETE FROM settings;
             INSERT INTO packages SELECT * FROM backup_db.packages;
             INSERT INTO steps SELECT * FROM backup_db.steps;
             INSERT INTO questions SELECT * FROM backup_db.questions;
             INSERT INTO attempts SELECT * FROM backup_db.attempts;
             INSERT INTO settings SELECT * FROM backup_db.settings;
             COMMIT;",
        )
        .map_err(|e| format!("Restore failed: {}", e))?;

        conn.execute("DETACH DATABASE backup_db", [])
            .map_err(|e| format!("DETACH failed: {}", e))?;
    }

    // Replace packages folder
    let app_data = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let packages_dst = app_data.join("packages");
    if packages_dst.exists() {
        std::fs::remove_dir_all(&packages_dst).map_err(|e| e.to_string())?;
    }
    let backup_packages = tmp.path().join("packages");
    if backup_packages.exists() {
        copy_dir_recursive(&backup_packages, &packages_dst).map_err(|e| e.to_string())?;
    }

    Ok(())
}

fn copy_dir_recursive(src: &std::path::Path, dst: &std::path::Path) -> std::io::Result<()> {
    std::fs::create_dir_all(dst)?;
    for entry in std::fs::read_dir(src)? {
        let entry = entry?;
        let s = entry.path();
        let d = dst.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copy_dir_recursive(&s, &d)?;
        } else {
            std::fs::copy(&s, &d)?;
        }
    }
    Ok(())
}

/// Wipe DB + packages folder.
#[tauri::command]
pub fn reset_app(app: AppHandle, state: State<AppState>) -> Result<(), String> {
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        conn.execute_batch(
            "BEGIN;
             DELETE FROM attempts;
             DELETE FROM questions;
             DELETE FROM steps;
             DELETE FROM packages;
             DELETE FROM settings;
             COMMIT;",
        )
        .map_err(|e| e.to_string())?;
    }

    let app_data = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let packages_dir = app_data.join("packages");
    if packages_dir.exists() {
        std::fs::remove_dir_all(&packages_dir).map_err(|e| e.to_string())?;
    }
    std::fs::create_dir_all(&packages_dir).map_err(|e| e.to_string())?;

    Ok(())
}
