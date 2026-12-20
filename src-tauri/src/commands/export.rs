use crate::db::AppState;
use rusqlite::params;
use std::io::Write;
use tauri::State;

/// Export a package as ZIP bytes. Reads all files from disk.
#[tauri::command]
pub fn export_package(package_id: String, state: State<AppState>) -> Result<Vec<u8>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;

    let dir_path: String = conn
        .query_row(
            "SELECT dir_path FROM packages WHERE id = ?1",
            params![package_id],
            |row| row.get(0),
        )
        .map_err(|e| format!("Package not found: {}", e))?;

    let dir = std::path::Path::new(&dir_path);
    if !dir.exists() {
        return Err(format!("Directory not found: {}", dir_path));
    }

    let mut buf = Vec::new();
    {
        let mut writer = zip::ZipWriter::new(std::io::Cursor::new(&mut buf));
        let opts: zip::write::FileOptions<()> =
            zip::write::FileOptions::default().compression_method(zip::CompressionMethod::Deflated);

        add_dir_to_zip(dir, dir, &mut writer, opts)?;
        writer.finish().map_err(|e| e.to_string())?;
    }

    Ok(buf)
}

fn add_dir_to_zip(
    root: &std::path::Path,
    current: &std::path::Path,
    writer: &mut zip::ZipWriter<std::io::Cursor<&mut Vec<u8>>>,
    opts: zip::write::FileOptions<()>,
) -> Result<(), String> {
    for entry in std::fs::read_dir(current).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        let rel = path.strip_prefix(root).map_err(|e| e.to_string())?;
        let rel_str = rel.to_string_lossy().replace('\\', "/");

        if entry.file_type().map_err(|e| e.to_string())?.is_dir() {
            add_dir_to_zip(root, &path, writer, opts)?;
        } else {
            writer
                .start_file(&rel_str, opts)
                .map_err(|e| e.to_string())?;
            let content = std::fs::read(&path).map_err(|e| e.to_string())?;
            writer.write_all(&content).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}
