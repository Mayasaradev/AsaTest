use asatest_core::parser::{jsonl_parser, toml_parser, zip_parser};
use asatest_core::validator::validate_package;
use std::path::PathBuf;

fn manifest_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
}

fn sample_pkg_dir() -> PathBuf {
    manifest_dir()
        .parent()
        .unwrap()
        .join("packages/mandarin-hsk1")
}

#[test]
fn parse_sample_package_end_to_end() {
    let dir = sample_pkg_dir();
    let toml_str = std::fs::read_to_string(dir.join("config.toml")).expect("config.toml");
    let pkg = toml_parser::parse_toml(&toml_str).expect("parse toml");
    assert_eq!(pkg.id, "mandarin-hsk1");
    assert_eq!(pkg.alur.len(), 3);

    let mut all_questions = vec![];
    for step in &pkg.alur {
        if matches!(step.jenis, asatest_core::models::StepType::Soal) {
            let content = std::fs::read_to_string(dir.join(&step.path)).expect("jsonl file");
            let qs = jsonl_parser::parse_jsonl(&content).expect("parse jsonl");
            all_questions.push(qs);
        } else {
            all_questions.push(vec![]);
        }
    }

    validate_package(&pkg, &all_questions).expect("package should be valid");

    // Pastikan setidaknya ada 3 soal + 2 flashcard
    let total: usize = all_questions.iter().map(|v| v.len()).sum();
    assert!(total >= 5, "expected at least 5 questions, got {}", total);
}

#[test]
fn zip_roundtrip() {
    use std::io::Write;
    let dir = sample_pkg_dir();
    let mut buf = Vec::new();
    {
        let mut writer = zip::ZipWriter::new(std::io::Cursor::new(&mut buf));
        let opts: zip::write::FileOptions<()> = zip::write::FileOptions::default();

        for entry in &["config.toml", "materi/pengenalan.md", "soal/bab1.jsonl"] {
            let content = std::fs::read(dir.join(entry)).unwrap();
            writer.start_file(*entry, opts).unwrap();
            writer.write_all(&content).unwrap();
        }
        writer.finish().unwrap();
    }

    let tmp = tempfile::tempdir().unwrap();
    zip_parser::extract_zip(&buf, tmp.path()).expect("extract");

    let extracted = std::fs::read_to_string(tmp.path().join("config.toml")).unwrap();
    assert!(extracted.contains("mandarin-hsk1"));
}
