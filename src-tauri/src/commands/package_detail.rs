use crate::commands::packages::{map_row as map_pkg_row, SELECT_COLS};
use crate::db::AppState;
use crate::models::PackageRow;
use asatest_core::models::Question;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StepDetail {
    pub id: i64,
    pub step_order: i64,
    pub jenis: String,
    pub title: Option<String>,
    pub file_path: String,
    pub folder_path: Option<String>,
    pub questions: Vec<Question>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PackageDetail {
    pub package: PackageRow,
    pub steps: Vec<StepDetail>,
}

fn map_question_row(row: &rusqlite::Row) -> rusqlite::Result<Question> {
    let type_str: String = row.get(0)?;
    let content_json: String = row.get(1)?;
    let interaction_json: Option<String> = row.get(2)?;
    let answer_json: String = row.get(3)?;
    let explanation_json: Option<String> = row.get(4)?;
    let tags_json: Option<String> = row.get(5)?;
    let bobot: f64 = row.get(6)?;
    let difficulty: Option<i64> = row.get(7)?;
    let id: String = row.get(8)?;
    let hint: Option<String> = row.get(9)?;
    let media_json: Option<String> = row.get(10)?;

    let qt = match type_str.as_str() {
        "multiplechoice" => asatest_core::models::QuestionType::MultipleChoice,
        "multiplechoicecomplex" => asatest_core::models::QuestionType::MultipleChoiceComplex,
        "truefalse" => asatest_core::models::QuestionType::TrueFalse,
        "shortanswer" => asatest_core::models::QuestionType::ShortAnswer,
        "complexfill" => asatest_core::models::QuestionType::ComplexFill,
        "matching" => asatest_core::models::QuestionType::Matching,
        "ordering" => asatest_core::models::QuestionType::Ordering,
        "reading" => asatest_core::models::QuestionType::Reading,
        "flashcard" => asatest_core::models::QuestionType::Flashcard,
        "hotspot" => asatest_core::models::QuestionType::Hotspot,
        _ => asatest_core::models::QuestionType::Unknown,
    };

    let content = serde_json::from_str(&content_json).unwrap_or_default();
    let interaction = interaction_json
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or(serde_json::Value::Null);
    let answer = serde_json::from_str(&answer_json).unwrap_or(serde_json::Value::Null);
    let explanation = explanation_json.and_then(|s| serde_json::from_str(&s).ok());
    let tags: Vec<String> = tags_json
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default();
    let media = media_json.and_then(|s| serde_json::from_str(&s).ok());

    Ok(Question {
        id,
        question_type: qt,
        bobot: bobot as f32,
        difficulty: difficulty.map(|d| d as u8),
        tags,
        content,
        interaction,
        answer,
        explanation,
        media,
        hint,
    })
}

#[tauri::command]
#[allow(clippy::type_complexity)]
pub fn get_package_detail(id: String, state: State<AppState>) -> Result<PackageDetail, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;

    let pkg_sql = format!("SELECT {} FROM packages WHERE id = ?1", SELECT_COLS);
    let package = conn
        .query_row(&pkg_sql, params![id], map_pkg_row)
        .map_err(|e| format!("Package '{}' tidak ditemukan: {}", id, e))?;

    let mut stmt = conn
        .prepare(
            "SELECT id, step_order, jenis, title, file_path, folder_path
             FROM steps WHERE package_id = ?1 ORDER BY step_order ASC",
        )
        .map_err(|e| e.to_string())?;
    let step_rows: Vec<(i64, i64, String, Option<String>, String, Option<String>)> = stmt
        .query_map(params![id], |row| {
            Ok((
                row.get(0)?,
                row.get(1)?,
                row.get(2)?,
                row.get(3)?,
                row.get(4)?,
                row.get(5)?,
            ))
        })
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();

    let mut steps = Vec::new();
    for (step_id, step_order, jenis, title, file_path, folder_path) in step_rows {
        let mut q_stmt = conn
            .prepare(
                "SELECT type, content_json, interaction_json, answer_json, explanation_json,
                        tags_json, bobot, difficulty, id, hint, NULL
                 FROM questions WHERE step_id = ?1 ORDER BY order_idx ASC",
            )
            .map_err(|e| e.to_string())?;
        let questions: Vec<Question> = q_stmt
            .query_map(params![step_id], map_question_row)
            .map_err(|e| e.to_string())?
            .filter_map(|r| r.ok())
            .collect();
        steps.push(StepDetail {
            id: step_id,
            step_order,
            jenis,
            title,
            file_path,
            folder_path,
            questions,
        });
    }

    Ok(PackageDetail { package, steps })
}
