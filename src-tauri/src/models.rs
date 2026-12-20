use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PackageRow {
    pub id: String,
    pub nama: String,
    pub deskripsi: Option<String>,
    pub versi: String,
    pub tipe: String,
    pub bahasa: Option<String>,
    pub tags_json: Option<String>,
    pub author_json: Option<String>,
    pub crypto_json: Option<String>,
    pub import_source: String,
    pub readonly: bool,
    pub created_at: String,
    pub updated_at: String,
    pub dir_path: String,
}

#[derive(Debug, Clone)]
pub struct TokenCache {
    pub access_token: String,
    pub expires_at_unix: i64,
}
