use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum PackageType {
    Materi,
    Soal,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum StepType {
    Materi,
    Soal,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default, PartialEq)]
pub struct Author {
    pub nama: Option<String>,
    pub email: Option<String>,
    pub url: Option<String>,
    pub github: Option<String>,
}

pub type CryptoWallet = HashMap<String, String>;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Step {
    pub jenis: StepType,
    pub path: String,
    pub title: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Package {
    pub id: String,
    pub nama: String,
    pub versi: String,
    pub tipe: PackageType,
    #[serde(default)]
    pub deskripsi: Option<String>,
    #[serde(default)]
    pub bahasa: Option<String>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub author: Author,
    #[serde(default)]
    pub crypto: CryptoWallet,
    pub alur: Vec<Step>,
}
