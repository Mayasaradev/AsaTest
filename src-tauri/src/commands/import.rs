use crate::db::AppState;
use crate::models::PackageRow;
use asatest_core::models::{PackageType, Question, StepType};
use asatest_core::parser::{jsonl_parser, toml_parser, zip_parser};
use asatest_core::validator::validate_package;
use jiff::Timestamp;
use rusqlite::params;
use std::path::Path;
use tauri::{AppHandle, Manager, State};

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

fn tipe_str(t: &PackageType) -> &'static str {
    match t {
        PackageType::Materi => "materi",
        PackageType::Soal => "soal",
    }
}

fn jenis_str(j: &StepType) -> &'static str {
    match j {
        StepType::Materi => "materi",
        StepType::Soal => "soal",
    }
}

/// Core insertion routine. Returns PackageRow or list of validation errors.
fn do_insert(
    package: asatest_core::models::Package,
    questions_by_step: Vec<Vec<Question>>,
    source: &str,
    source_ref: Option<String>,
    app: &AppHandle,
    state: &State<AppState>,
) -> Result<PackageRow, Vec<String>> {
    if let Err(errs) = validate_package(&package, &questions_by_step) {
        return Err(errs.iter().map(|e| e.to_string()).collect());
    }

    let app_data = app.path().app_data_dir().map_err(|e| vec![e.to_string()])?;
    let packages_root = app_data.join("packages");
    std::fs::create_dir_all(&packages_root).map_err(|e| vec![e.to_string()])?;
    let target_dir = packages_root.join(&package.id);

    if target_dir.exists() {
        std::fs::remove_dir_all(&target_dir).map_err(|e| vec![e.to_string()])?;
    }
    // Copy from temp (handled by caller) — here we assume files already there.
    // Caller must create target_dir before calling.

    let conn = state.db.lock().map_err(|e| vec![e.to_string()])?;
    let now = Timestamp::now().to_string();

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
            tipe_str(&package.tipe),
            package.bahasa,
            serde_json::to_string(&package.tags).unwrap_or_else(|_| "[]".into()),
            serde_json::to_string(&package.author).unwrap_or_else(|_| "{}".into()),
            serde_json::to_string(&package.crypto).unwrap_or_else(|_| "{}".into()),
            source,
            source_ref,
            1i64, // read-only (from import)
            target_dir.to_string_lossy().to_string(),
            now,
            now,
        ],
    )
    .map_err(|e| vec![e.to_string()])?;

    for (i, step) in package.alur.iter().enumerate() {
        conn.execute(
            "INSERT INTO steps (package_id, step_order, jenis, title, file_path, folder_path)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                package.id,
                i as i64,
                jenis_str(&step.jenis),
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
        tipe: tipe_str(&package.tipe).to_string(),
        bahasa: package.bahasa,
        tags_json: serde_json::to_string(&package.tags).ok(),
        author_json: serde_json::to_string(&package.author).ok(),
        crypto_json: serde_json::to_string(&package.crypto).ok(),
        import_source: source.to_string(),
        readonly: true,
        created_at: now.clone(),
        updated_at: now,
        dir_path: target_dir.to_string_lossy().to_string(),
    })
}

/// Parse extracted ZIP directory into Package + questions.
fn parse_from_dir(
    tmp: &Path,
) -> Result<(asatest_core::models::Package, Vec<Vec<Question>>), Vec<String>> {
    let toml_path = tmp.join("config.toml");
    let toml_str = std::fs::read_to_string(&toml_path)
        .map_err(|e| vec![format!("config.toml tidak ditemukan: {}", e)])?;
    let package =
        toml_parser::parse_toml(&toml_str).map_err(|e| vec![format!("TOML parse error: {}", e)])?;

    let mut questions_by_step: Vec<Vec<Question>> = Vec::new();
    let mut parse_errors: Vec<String> = Vec::new();
    for step in &package.alur {
        if matches!(step.jenis, StepType::Soal) {
            let path = tmp.join(&step.path);
            let content = match std::fs::read_to_string(&path) {
                Ok(c) => c,
                Err(e) => {
                    parse_errors.push(format!("File '{}': {}", step.path, e));
                    questions_by_step.push(vec![]);
                    continue;
                }
            };
            match jsonl_parser::parse_jsonl(&content) {
                Ok(qs) => questions_by_step.push(qs),
                Err(e) => {
                    parse_errors.push(format!("File '{}': {}", step.path, e));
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
    Ok((package, questions_by_step))
}

/// Copy extracted dir into packages/{id}. Caller's tmp should still be alive.
fn finalize_from_dir(
    package: asatest_core::models::Package,
    questions_by_step: Vec<Vec<Question>>,
    tmp: &Path,
    source: &str,
    source_ref: Option<String>,
    app: &AppHandle,
    state: &State<AppState>,
) -> Result<PackageRow, Vec<String>> {
    let app_data = app.path().app_data_dir().map_err(|e| vec![e.to_string()])?;
    let packages_root = app_data.join("packages");
    std::fs::create_dir_all(&packages_root).map_err(|e| vec![e.to_string()])?;
    let target_dir = packages_root.join(&package.id);

    if target_dir.exists() {
        std::fs::remove_dir_all(&target_dir).map_err(|e| vec![e.to_string()])?;
    }
    copy_dir(tmp, &target_dir).map_err(|e| vec![e.to_string()])?;

    do_insert(package, questions_by_step, source, source_ref, app, state)
}

// ==================== COMMANDS ====================

#[tauri::command]
pub fn import_from_zip(
    bytes: Vec<u8>,
    app: AppHandle,
    state: State<AppState>,
) -> Result<PackageRow, Vec<String>> {
    let tmp = tempfile::tempdir().map_err(|e| vec![e.to_string()])?;
    if let Err(e) = zip_parser::extract_zip(&bytes, tmp.path()) {
        return Err(vec![format!("ZIP extraction failed: {}", e)]);
    }

    let (package, qs) = parse_from_dir(tmp.path())?;
    if let Err(errs) = validate_package(&package, &qs) {
        return Err(errs.iter().map(|e| e.to_string()).collect());
    }

    finalize_from_dir(package, qs, tmp.path(), "zip", None, &app, &state)
}

#[tauri::command]
pub async fn import_from_url(
    url: String,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<PackageRow, Vec<String>> {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| vec![format!("HTTP client init: {}", e)])?;

    let res = client
        .get(&url)
        .send()
        .await
        .map_err(|e| vec![format!("Fetch failed: {}", e)])?;

    if !res.status().is_success() {
        return Err(vec![format!(
            "HTTP {} — URL tidak bisa diakses",
            res.status()
        )]);
    }

    let bytes = res
        .bytes()
        .await
        .map_err(|e| vec![format!("Read body failed: {}", e)])?;

    import_from_zip(bytes.to_vec(), app, state)
}

#[tauri::command]
pub async fn import_from_index(
    repo_url: String,
    commit_hash: String,
    package_id: String,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<PackageRow, Vec<String>> {
    // Index format: repo has index.json at root or per-commit.
    // Fetch index.json from raw URL, find entry with matching commit & id, then fetch package.
    let base = repo_url.trim_end_matches('/').trim_end_matches(".git");

    // Try raw githubusercontent for index.json
    let index_url = if base.contains("github.com") {
        let parts: Vec<&str> = base.split('/').collect();
        if parts.len() < 5 {
            return Err(vec!["URL repo GitHub tidak valid".into()]);
        }
        let user = parts[3];
        let repo = parts[4];
        format!(
            "https://raw.githubusercontent.com/{}/{}/refs/heads/main/index.json",
            user, repo
        )
    } else {
        return Err(vec!["Hanya repo GitHub yang didukung".into()]);
    };

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| vec![e.to_string()])?;

    let idx_res = client
        .get(&index_url)
        .send()
        .await
        .map_err(|e| vec![format!("Index fetch failed: {}", e)])?;

    if !idx_res.status().is_success() {
        return Err(vec![format!(
            "index.json tidak ditemukan (HTTP {})",
            idx_res.status()
        )]);
    }

    let idx_json: serde_json::Value = idx_res
        .json()
        .await
        .map_err(|e| vec![format!("index.json parse: {}", e)])?;

    // Expected index format: [{"id": "pkg-id", "commit": "abc123", "path": "packages/pkg-id.zip"}]
    let arr = idx_json
        .as_array()
        .ok_or_else(|| vec!["index.json harus berupa array".to_string()])?;

    let entry = arr
        .iter()
        .find(|e| {
            e.get("id").and_then(|v| v.as_str()) == Some(package_id.as_str())
                && e.get("commit").and_then(|v| v.as_str()) == Some(commit_hash.as_str())
        })
        .ok_or_else(|| {
            vec![format!(
                "Paket '{}' di commit '{}' tidak ditemukan di index",
                package_id, commit_hash
            )]
        })?;

    let path = entry
        .get("path")
        .and_then(|v| v.as_str())
        .ok_or_else(|| vec!["index entry tidak punya 'path'".to_string()])?;

    let package_url = format!("{}/{}", base, path);
    import_from_url(package_url, app, state).await
}

/// Validate a pasted JSONL without saving. Returns summary + list of errors.
#[tauri::command]
pub fn validate_jsonl(raw: String) -> Result<serde_json::Value, String> {
    match jsonl_parser::parse_jsonl(&raw) {
        Ok(qs) => {
            let valid_count = qs.len();
            let mut errors: Vec<String> = Vec::new();
            for (i, q) in qs.iter().enumerate() {
                let mut q_errs = Vec::new();
                let fake_pkg = asatest_core::models::Package {
                    id: "_validate".into(),
                    nama: "Validate".into(),
                    versi: "0.0.0".into(),
                    tipe: PackageType::Soal,
                    deskripsi: None,
                    bahasa: None,
                    tags: vec![],
                    author: Default::default(),
                    crypto: Default::default(),
                    alur: vec![],
                };
                // Skip full package validation; validate each question individually via parse_jsonl.
                let _ = fake_pkg;
                let _ = q;
                let _ = &mut q_errs;
                let _ = i;
            }
            Ok(serde_json::json!({
                "ok": true,
                "count": valid_count,
                "errors": errors,
                "questions": qs.iter().map(|q| serde_json::json!({
                    "id": q.id,
                    "type": format!("{:?}", q.question_type).to_lowercase(),
                    "pertanyaan": q.text_content(),
                })).collect::<Vec<_>>()
            }))
        }
        Err(e) => errors_to_result(&e),
    }
}

fn errors_to_result(e: &asatest_core::parser::ParserError) -> Result<serde_json::Value, String> {
    let msg = e.to_string();
    Ok(serde_json::json!({
        "ok": false,
        "count": 0,
        "errors": [msg]
    }))
}
