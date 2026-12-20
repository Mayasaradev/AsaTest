use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum QuestionType {
    MultipleChoice,
    MultipleChoiceComplex,
    TrueFalse,
    ShortAnswer,
    ComplexFill,
    Matching,
    Ordering,
    Reading,
    Flashcard,
    Hotspot,
    #[serde(other)]
    Unknown,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum ContentBlock {
    Text {
        value: String,
    },
    Code {
        language: String,
        value: String,
    },
    Image {
        src: String,
    },
    Audio {
        src: String,
        #[serde(default)]
        max_play: Option<u32>,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Media {
    pub audio: Option<String>,
    pub image: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MatchingLeft {
    pub id: String,
    pub content: Vec<ContentBlock>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MatchingRight {
    pub id: String,
    pub content: Vec<ContentBlock>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OrderingItem {
    pub id: String,
    pub content: Vec<ContentBlock>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HotspotRegion {
    pub id: String,
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    #[serde(default)]
    pub benar: bool,
    pub label: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReadingSubQuestion {
    pub id: String,
    #[serde(rename = "type")]
    pub question_type: QuestionType,
    pub content: Vec<ContentBlock>,
    #[serde(default)]
    pub interaction: serde_json::Value,
    pub answer: serde_json::Value,
}

/// Soal dalam satu paket. Field `interaction` dan `answer` bersifat polymorphic:
/// divalidasi berdasarkan `type`. Ini memungkinkan penambahan tipe baru tanpa
/// mengubah struct ini.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Question {
    pub id: String,
    #[serde(rename = "type")]
    pub question_type: QuestionType,
    #[serde(default = "default_bobot")]
    pub bobot: f32,
    #[serde(default)]
    pub difficulty: Option<u8>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub content: Vec<ContentBlock>,
    #[serde(default)]
    pub interaction: serde_json::Value,
    #[serde(default)]
    pub answer: serde_json::Value,
    #[serde(default)]
    pub explanation: Option<Vec<ContentBlock>>,
    #[serde(default)]
    pub media: Option<Media>,
    #[serde(default)]
    pub hint: Option<String>,
}

fn default_bobot() -> f32 {
    1.0
}

impl Question {
    /// Konversi `content` block menjadi teks polos (untuk preview/teks).
    pub fn text_content(&self) -> String {
        self.content
            .iter()
            .filter_map(|b| match b {
                ContentBlock::Text { value } => Some(value.as_str()),
                ContentBlock::Code { value, .. } => Some(value.as_str()),
                _ => None,
            })
            .collect::<Vec<_>>()
            .join(" ")
    }
}

/// Konversi dynamic Answer value menjadi map untuk validasi fleksibel.
pub type AnswerMap = HashMap<String, serde_json::Value>;
