use crate::models::Question;
use crate::parser::ParserError;

/// Parse konten JSONL menjadi daftar soal. Baris kosong diabaikan.
/// Mengembalikan error yang menyebutkan nomor baris agar user tahu
/// mana yang perlu diperbaiki.
pub fn parse_jsonl(content: &str) -> Result<Vec<Question>, ParserError> {
    let mut questions = Vec::new();
    // Strip BOM jika ada
    let content = content.strip_prefix('\u{feff}').unwrap_or(content);

    for (idx, line) in content.lines().enumerate() {
        let line_num = idx + 1;
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let q: Question = serde_json::from_str(trimmed).map_err(|e| ParserError::JsonlParse {
            line: line_num,
            message: e.to_string(),
        })?;
        questions.push(q);
    }

    Ok(questions)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_single_question() {
        let jsonl = r#"{"id":"q1","type":"multiple_choice","content":[{"kind":"text","value":"2+2?"}],"interaction":{"choices":[]},"answer":{"correct_ids":["A"]}}"#;
        let qs = parse_jsonl(jsonl).unwrap();
        assert_eq!(qs.len(), 1);
        assert_eq!(qs[0].id, "q1");
    }

    #[test]
    fn skips_empty_lines() {
        let jsonl =
            "\n\n{\"id\":\"q1\",\"type\":\"short_answer\",\"answer\":{\"correct\":[\"x\"]}}\n\n";
        let qs = parse_jsonl(jsonl).unwrap();
        assert_eq!(qs.len(), 1);
    }

    #[test]
    fn error_includes_line_number() {
        let jsonl = "{\"id\":\"q1\",\"type\":\"short_answer\"}\n{BROKEN\n";
        let err = parse_jsonl(jsonl).unwrap_err();
        match err {
            ParserError::JsonlParse { line, .. } => assert_eq!(line, 2),
            other => panic!("wrong error: {:?}", other),
        }
    }
}
