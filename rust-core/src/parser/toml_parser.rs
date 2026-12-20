use crate::models::{Author, CryptoWallet, Package, PackageType, Step, StepType};
use crate::parser::ParserError;
use serde::Deserialize;

#[derive(Debug, Deserialize)]
struct ConfigToml {
    package: PackageSection,
    #[serde(default)]
    author: AuthorToml,
    #[serde(default)]
    crypto: CryptoWallet,
    #[serde(default)]
    alur: Vec<AlurEntry>,
}

#[derive(Debug, Deserialize)]
struct PackageSection {
    id: String,
    nama: String,
    versi: String,
    tipe: PackageType,
    #[serde(default)]
    deskripsi: Option<String>,
    #[serde(default)]
    bahasa: Option<String>,
    #[serde(default)]
    tags: Vec<String>,
}

#[derive(Debug, Deserialize, Default)]
struct AuthorToml {
    #[serde(default)]
    nama: Option<String>,
    #[serde(default)]
    email: Option<String>,
    #[serde(default)]
    url: Option<String>,
    #[serde(default)]
    github: Option<String>,
}

#[derive(Debug, Deserialize)]
struct AlurEntry {
    jenis: StepType,
    path: String,
    #[serde(default)]
    title: Option<String>,
}

impl From<AuthorToml> for Author {
    fn from(a: AuthorToml) -> Self {
        Author {
            nama: a.nama,
            email: a.email,
            url: a.url,
            github: a.github,
        }
    }
}

/// Parse `config.toml` dari string. Return `Package`.
pub fn parse_toml(content: &str) -> Result<Package, ParserError> {
    let cfg: ConfigToml =
        toml::from_str(content).map_err(|e| ParserError::TomlParse(e.to_string()))?;

    let steps: Vec<Step> = cfg
        .alur
        .into_iter()
        .map(|a| Step {
            jenis: a.jenis,
            path: a.path,
            title: a.title,
        })
        .collect();

    Ok(Package {
        id: cfg.package.id,
        nama: cfg.package.nama,
        versi: cfg.package.versi,
        tipe: cfg.package.tipe,
        deskripsi: cfg.package.deskripsi,
        bahasa: cfg.package.bahasa,
        tags: cfg.package.tags,
        author: cfg.author.into(),
        crypto: cfg.crypto,
        alur: steps,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE: &str = r#"
[package]
id = "mandarin-hsk1"
nama = "Mandarin HSK 1"
versi = "1.0.0"
tipe = "materi"
bahasa = "id"
tags = ["hsk1", "mandarin"]

[author]
nama = "Demo"

[crypto]
BTC = "bc1q..."

[[alur]]
jenis = "materi"
path = "materi/pengenalan.md"
title = "Pengenalan"

[[alur]]
jenis = "soal"
path = "soal/bab1.jsonl"
title = "Latihan Bab 1"
"#;

    #[test]
    fn parses_basic_toml() {
        let pkg = parse_toml(SAMPLE).unwrap();
        assert_eq!(pkg.id, "mandarin-hsk1");
        assert_eq!(pkg.nama, "Mandarin HSK 1");
        assert_eq!(pkg.alur.len(), 2);
        assert_eq!(pkg.alur[0].path, "materi/pengenalan.md");
        assert_eq!(pkg.crypto.get("BTC").unwrap(), "bc1q...");
    }

    #[test]
    fn rejects_invalid_toml() {
        let bad = "this is not toml";
        assert!(parse_toml(bad).is_err());
    }
}
