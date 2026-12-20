use crate::db::AppState;
use crate::models::PackageRow;
use asatest_core::models::{Package, PackageType, Question, StepType};
use asatest_core::parser::{jsonl_parser, toml_parser};
use asatest_core::validator::validate_package;
use jiff::Timestamp;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::Path;
use tauri::{AppHandle, Manager, State};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditorValidationPreview {
    pub ok: bool,
    pub id: Option<String>,
    pub nama: Option<String>,
    pub step_count: usize,
    pub question_count: usize,
    pub errors: Vec<String>,
}

fn copy_dir(src: &Path, dst: &Path) -> std::io::Result<()> {
    std::fs::create_dir_all(dst)?;
    for entry in std::fs::read_dir(src)? {
        let entry = entry?;
        let ty = entry.file_type()?;
        let src_path = entry.path();
        let dst_path = dst.join(entry.file_name());
        if ty.is_dir() {
            copy_dir(&src_path, &dst_path)?;
        } else {
            std::fs::copy(&src_path, &dst_path)?;
        }
    }
    Ok(())
}

fn folder_from_path(path: &str) -> Option<String> {
    Path::new(path)
        .parent()
        .and_then(|p| p.to_str())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
}

fn parse_and_validate(
    files: &HashMap<String, String>,
) -> Result<(Package, Vec<Vec<Question>>), Vec<String>> {
    let tmp = tempfile::tempdir().map_err(|e| vec![e.to_string()])?;

    for (path, content) in files {
        let full = tmp.path().join(path);
        if let Some(p) = full.parent() {
            std::fs::create_dir_all(p).map_err(|e| vec![e.to_string()])?;
        }
        std::fs::write(&full, content).map_err(|e| vec![e.to_string()])?;
    }

    let toml_str = std::fs::read_to_string(tmp.path().join("config.toml"))
        .map_err(|_| vec!["config.toml wajib ada".to_string()])?;
    let package =
        toml_parser::parse_toml(&toml_str).map_err(|e| vec![format!("TOML error: {}", e)])?;

    let mut questions_by_step = Vec::new();
    let mut parse_errors = Vec::new();
    for step in &package.alur {
        if matches!(step.jenis, StepType::Soal) {
            let path = tmp.path().join(&step.path);
            match std::fs::read_to_string(&path) {
                Ok(c) => match jsonl_parser::parse_jsonl(&c) {
                    Ok(qs) => questions_by_step.push(qs),
                    Err(e) => {
                        parse_errors.push(format!("File '{}': {}", step.path, e));
                        questions_by_step.push(vec![]);
                    }
                },
                Err(_) => {
                    parse_errors.push(format!("File '{}' tidak ditemukan", step.path));
                    questions_by_step.push(vec![]);
                }
            }
        } else {
            questions_by_step.push(vec![]);
        }
    }
    if !parse_errors.is_empty() {
        return Err(parse_errors);
    }

    if let Err(errs) = validate_package(&package, &questions_by_step) {
        return Err(errs.iter().map(|e| e.to_string()).collect());
    }

    Ok((package, questions_by_step))
}

#[tauri::command]
pub fn validate_editor_files(files: HashMap<String, String>) -> EditorValidationPreview {
    match parse_and_validate(&files) {
        Ok((pkg, qs)) => {
            let total: usize = qs.iter().map(|v| v.len()).sum();
            EditorValidationPreview {
                ok: true,
                id: Some(pkg.id),
                nama: Some(pkg.nama),
                step_count: pkg.alur.len(),
                question_count: total,
                errors: vec![],
            }
        }
        Err(errors) => EditorValidationPreview {
            ok: false,
            id: None,
            nama: None,
            step_count: 0,
            question_count: 0,
            errors,
        },
    }
}

#[tauri::command]
pub fn save_editor_package(
    files: HashMap<String, String>,
    app: AppHandle,
    state: State<AppState>,
) -> Result<PackageRow, Vec<String>> {
    let (package, questions_by_step) = parse_and_validate(&files)?;

    let tmp = tempfile::tempdir().map_err(|e| vec![e.to_string()])?;
    for (path, content) in &files {
        let full = tmp.path().join(path);
        if let Some(p) = full.parent() {
            std::fs::create_dir_all(p).map_err(|e| vec![e.to_string()])?;
        }
        std::fs::write(&full, content).map_err(|e| vec![e.to_string()])?;
    }

    let app_data = app.path().app_data_dir().map_err(|e| vec![e.to_string()])?;
    let packages_root = app_data.join("packages");
    std::fs::create_dir_all(&packages_root).map_err(|e| vec![e.to_string()])?;
    let target_dir = packages_root.join(&package.id);

    if target_dir.exists() {
        std::fs::remove_dir_all(&target_dir).map_err(|e| vec![e.to_string()])?;
    }
    copy_dir(tmp.path(), &target_dir).map_err(|e| vec![e.to_string()])?;

    let conn = state.db.lock().map_err(|e| vec![e.to_string()])?;
    let now = Timestamp::now().to_string();
    let tipe_str = match package.tipe {
        PackageType::Materi => "materi",
        PackageType::Soal => "soal",
    };

    conn.execute(
        "INSERT OR REPLACE INTO packages
         (id, nama, deskripsi, versi, tipe, bahasa, tags_json, author_json, crypto_json,
          import_source, import_source_ref, readonly, dir_path, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)",
        params![
            package.id,
            package.nama,
            package.deskripsi,
            package.versi,
            tipe_str,
            package.bahasa,
            serde_json::to_string(&package.tags).unwrap_or_else(|_| "[]".into()),
            serde_json::to_string(&package.author).unwrap_or_else(|_| "{}".into()),
            serde_json::to_string(&package.crypto).unwrap_or_else(|_| "{}".into()),
            "editor",
            Option::<String>::None,
            0i64,
            target_dir.to_string_lossy().to_string(),
            now,
            now,
        ],
    )
    .map_err(|e| vec![e.to_string()])?;

    for (i, step) in package.alur.iter().enumerate() {
        let jenis_str = match step.jenis {
            StepType::Materi => "materi",
            StepType::Soal => "soal",
        };
        conn.execute(
            "INSERT INTO steps (package_id, step_order, jenis, title, file_path, folder_path)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                package.id,
                i as i64,
                jenis_str,
                step.title,
                step.path,
                folder_from_path(&step.path),
            ],
        )
        .map_err(|e| vec![e.to_string()])?;
        let step_id = conn.last_insert_rowid();

        if let Some(qs) = questions_by_step.get(i) {
            for (qi, q) in qs.iter().enumerate() {
                conn.execute(
                    "INSERT OR REPLACE INTO questions
                     (id, package_id, step_id, order_idx, type, bobot, difficulty,
                      content_json, interaction_json, answer_json, explanation_json, tags_json)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
                    params![
                        q.id,
                        package.id,
                        step_id,
                        qi as i64,
                        format!("{:?}", q.question_type).to_lowercase(),
                        q.bobot,
                        q.difficulty,
                        serde_json::to_string(&q.content).unwrap_or_else(|_| "[]".into()),
                        serde_json::to_string(&q.interaction).unwrap_or_else(|_| "{}".into()),
                        serde_json::to_string(&q.answer).unwrap_or_else(|_| "{}".into()),
                        q.explanation
                            .as_ref()
                            .map(|e| serde_json::to_string(e).unwrap_or_else(|_| "[]".into())),
                        serde_json::to_string(&q.tags).unwrap_or_else(|_| "[]".into()),
                    ],
                )
                .map_err(|e| vec![e.to_string()])?;
            }
        }
    }

    Ok(PackageRow {
        id: package.id.clone(),
        nama: package.nama,
        deskripsi: package.deskripsi,
        versi: package.versi,
        tipe: tipe_str.to_string(),
        bahasa: package.bahasa,
        tags_json: serde_json::to_string(&package.tags).ok(),
        author_json: serde_json::to_string(&package.author).ok(),
        crypto_json: serde_json::to_string(&package.crypto).ok(),
        import_source: "editor".into(),
        readonly: false,
        created_at: now.clone(),
        updated_at: now,
        dir_path: target_dir.to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub fn read_editor_package(
    package_id: String,
    state: State<AppState>,
) -> Result<HashMap<String, String>, Vec<String>> {
    let conn = state.db.lock().map_err(|e| vec![e.to_string()])?;

    let dir_path: String = conn
        .query_row(
            "SELECT dir_path FROM packages WHERE id = ?1",
            params![package_id],
            |row| row.get(0),
        )
        .map_err(|e| vec![format!("Package not found: {}", e)])?;

    let mut stmt = conn
        .prepare("SELECT file_path FROM steps WHERE package_id = ?1")
        .map_err(|e| vec![e.to_string()])?;
    let step_paths: Vec<String> = stmt
        .query_map(params![package_id], |row| row.get(0))
        .map_err(|e| vec![e.to_string()])?
        .filter_map(|r| r.ok())
        .collect();

    let mut files = HashMap::new();
    let dir = std::path::Path::new(&dir_path);

    if let Ok(c) = std::fs::read_to_string(dir.join("config.toml")) {
        files.insert("config.toml".to_string(), c);
    }
    for p in step_paths {
        if let Ok(c) = std::fs::read_to_string(dir.join(&p)) {
            files.insert(p, c);
        }
    }

    Ok(files)
}

/// Parse TOML into structured meta + steps for frontend GUI.
#[tauri::command]
pub fn parse_toml_meta(raw: String) -> Result<serde_json::Value, String> {
    let pkg = toml_parser::parse_toml(&raw).map_err(|e| e.to_string())?;
    let tipe = match pkg.tipe {
        PackageType::Materi => "materi",
        PackageType::Soal => "soal",
    };
    Ok(serde_json::json!({
        "meta": {
            "id": pkg.id,
            "nama": pkg.nama,
            "deskripsi": pkg.deskripsi,
            "versi": pkg.versi,
            "tipe": tipe,
            "bahasa": pkg.bahasa,
            "tags": pkg.tags,
            "author": pkg.author,
            "crypto": pkg.crypto,
        },
        "steps": pkg.alur.iter().map(|s| {
            let jenis = match s.jenis {
                StepType::Materi => "materi",
                StepType::Soal => "soal",
            };
            serde_json::json!({
                "path": s.path,
                "title": s.title,
                "jenis": jenis,
            })
        }).collect::<Vec<_>>(),
    }))
}
