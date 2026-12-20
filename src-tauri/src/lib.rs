mod commands;
mod db;
mod migrations;
mod models;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let app_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app_data_dir");
            std::fs::create_dir_all(&app_dir).expect("failed to create app_data_dir");

            let db_path = app_dir.join("asatest.db");
            let conn = rusqlite::Connection::open(&db_path).expect("failed to open SQLite DB");
            conn.execute_batch("PRAGMA foreign_keys = ON;")
                .expect("failed to enable foreign_keys");
            migrations::run(&conn).expect("failed to run migrations");

            app.manage(db::AppState {
                db: std::sync::Mutex::new(conn),
                token_cache: std::sync::Mutex::new(None),
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::packages::list_packages,
            commands::packages::get_package,
            commands::packages::delete_package,
            commands::package_detail::get_package_detail,
            commands::import::import_from_zip,
            commands::import::import_from_url,
            commands::import::import_from_index,
            commands::import::validate_jsonl,
            commands::export::export_package,
            commands::settings::settings_get_all,
            commands::settings::settings_set,
            commands::exercise::check_answer,
            commands::exercise::save_attempt,
            commands::exercise::list_attempts,
            commands::exercise::get_attempt,
            commands::exercise::delete_attempt,
            commands::step_file::read_step_file,
            commands::editor::validate_editor_files,
            commands::editor::save_editor_package,
            commands::editor::read_editor_package,
            commands::editor::parse_toml_meta,
            commands::backup::storage_info,
            commands::backup::backup_all,
            commands::backup::restore_backup,
            commands::backup::reset_app,
            commands::licenses::get_licenses,
            commands::oauth::google_sign_in,
            commands::oauth::google_sign_out,
            commands::drive::drive_remote_info,
            commands::sync::sync_status,
            commands::sync::sync_push,
            commands::sync::sync_pull,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
