use crate::db::AppState;
use asatest_core::models::{AnswerRecord, Attempt, Question};
use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttemptSummary {
    pub id: i64,
    pub package_id: String,
    pub step_id: i64,
    pub package_title: String,
    pub step_title: Option<String>,
    pub started_at: String,
    pub finished_at: Option<String>,
    pub score: f32,
    pub total: f32,
    pub percentage: f32,
}

/// Cek satu jawaban. Dipanggil frontend setelah user submit.
#[tauri::command]
pub fn check_answer(question_json: String, user_answer: serde_json::Value) -> Result<bool, String> {
    let q: Question =
        serde_json::from_str(&question_json).map_err(|e| format!("question parse: {}", e))?;
    Ok(asatest_core::scoring::check_answer(&q, &user_answer))
}

/// Simpan attempt selesai. Return ID yang baru di-insert.
#[tauri::command]
pub fn save_attempt(attempt: Attempt, state: State<AppState>) -> Result<i64, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let answers_json =
        serde_json::to_string(&attempt.answers).map_err(|e| format!("serialize answers: {}", e))?;

    conn.execute(
        "INSERT INTO attempts
         (package_id, step_id, package_title, step_title, started_at, finished_at,
          score, total, percentage, answers_json)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        params![
            attempt.package_id,
            attempt.step_id,
            attempt.package_title,
            attempt.step_title,
            attempt.started_at,
            attempt.finished_at,
            attempt.score,
            attempt.total,
            attempt.percentage,
            answers_json,
        ],
    )
    .map_err(|e| e.to_string())?;

    Ok(conn.last_insert_rowid())
}

#[tauri::command]
pub fn list_attempts(
    package_id: Option<String>,
    state: State<AppState>,
) -> Result<Vec<AttemptSummary>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let (sql, params_vec): (String, Vec<Box<dyn rusqlite::ToSql>>) =
        if let Some(pid) = package_id {
            (
            "SELECT id, package_id, step_id, package_title, step_title, started_at, finished_at,
                    score, total, percentage
             FROM attempts WHERE package_id = ?1 ORDER BY started_at DESC".to_string(),
            vec![Box::new(pid)],
        )
        } else {
            (
            "SELECT id, package_id, step_id, package_title, step_title, started_at, finished_at,
                    score, total, percentage
             FROM attempts ORDER BY started_at DESC".to_string(),
            vec![],
        )
        };

    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let param_refs: Vec<&dyn rusqlite::ToSql> = params_vec.iter().map(|b| b.as_ref()).collect();

    let rows = stmt
        .query_map(&param_refs[..], |row| {
            Ok(AttemptSummary {
                id: row.get(0)?,
                package_id: row.get(1)?,
                step_id: row.get(2)?,
                package_title: row.get(3)?,
                step_title: row.get(4)?,
                started_at: row.get(5)?,
                finished_at: row.get(6)?,
                score: row.get(7)?,
                total: row.get(8)?,
                percentage: row.get(9)?,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(rows.filter_map(|r| r.ok()).collect())
}

#[tauri::command]
pub fn get_attempt(id: i64, state: State<AppState>) -> Result<Option<Attempt>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, package_id, step_id, package_title, step_title, started_at, finished_at,
                    score, total, percentage, answers_json
             FROM attempts WHERE id = ?1",
        )
        .map_err(|e| e.to_string())?;

    let row_opt = stmt
        .query_row(params![id], |row| {
            let answers_json: String = row.get(10)?;
            let answers: Vec<AnswerRecord> =
                serde_json::from_str(&answers_json).unwrap_or_default();
            Ok(Attempt {
                id: row.get(0)?,
                package_id: row.get(1)?,
                step_id: row.get(2)?,
                package_title: row.get(3)?,
                step_title: row.get(4)?,
                started_at: row.get(5)?,
                finished_at: row.get(6)?,
                score: row.get(7)?,
                total: row.get(8)?,
                percentage: row.get(9)?,
                answers,
            })
        })
        .ok();

    Ok(row_opt)
}

#[tauri::command]
pub fn delete_attempt(id: i64, state: State<AppState>) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM attempts WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}
