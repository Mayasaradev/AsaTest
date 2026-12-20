use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnswerRecord {
    pub question_id: String,
    pub user_answer: serde_json::Value,
    pub is_correct: bool,
    pub bobot: f32,
    #[serde(default)]
    pub time_ms: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Attempt {
    pub id: Option<i64>,
    pub package_id: String,
    pub step_id: i64,
    pub package_title: String,
    pub step_title: Option<String>,
    pub started_at: String,
    pub finished_at: Option<String>,
    pub score: f32,
    pub total: f32,
    pub percentage: f32,
    pub answers: Vec<AnswerRecord>,
}
