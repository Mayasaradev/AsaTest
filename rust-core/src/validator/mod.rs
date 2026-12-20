use crate::models::{ContentBlock, Question};
use thiserror::Error;

#[derive(Debug, Clone, Error)]
pub enum ValidationError {
    #[error("Soal {qid}: {message}")]
    Question { qid: String, message: String },
    #[error("Paket: {message}")]
    Package { message: String },
    #[error("Alur #{index}: {message}")]
    Alur { index: usize, message: String },
}

/// Validasi seluruh paket: metadata + setiap soal.
pub fn validate_package(
    package: &crate::models::Package,
    questions_by_step: &[Vec<Question>],
) -> Result<(), Vec<ValidationError>> {
    let mut errors = Vec::new();

    if package.id.trim().is_empty() {
        errors.push(ValidationError::Package {
            message: "id tidak boleh kosong".into(),
        });
    }
    if package.nama.trim().is_empty() {
        errors.push(ValidationError::Package {
            message: "nama tidak boleh kosong".into(),
        });
    }
    if package.alur.is_empty() {
        errors.push(ValidationError::Package {
            message: "alur tidak boleh kosong, minimal 1 tahap".into(),
        });
    }

    for (i, step) in package.alur.iter().enumerate() {
        if step.path.trim().is_empty() {
            errors.push(ValidationError::Alur {
                index: i,
                message: "path tidak boleh kosong".into(),
            });
        }
    }

    for qs in questions_by_step {
        let mut seen_ids = std::collections::HashSet::new();
        for q in qs {
            if q.id.trim().is_empty() {
                errors.push(ValidationError::Question {
                    qid: "(kosong)".into(),
                    message: "id wajib diisi".into(),
                });
            } else if !seen_ids.insert(&q.id) {
                errors.push(ValidationError::Question {
                    qid: q.id.clone(),
                    message: "id duplikat dalam satu file".into(),
                });
            }
            validate_question(q, &mut errors);
        }
    }

    if errors.is_empty() {
        Ok(())
    } else {
        Err(errors)
    }
}

/// Validasi satu soal berdasarkan tipenya. Menambahkan error ke `errors`.
pub fn validate_question(q: &Question, errors: &mut Vec<ValidationError>) {
    if q.bobot <= 0.0 {
        errors.push(ValidationError::Question {
            qid: q.id.clone(),
            message: "bobot harus lebih dari 0".into(),
        });
    }

    if let Some(d) = q.difficulty {
        if !(1u8..=5u8).contains(&d) {
            errors.push(ValidationError::Question {
                qid: q.id.clone(),
                message: format!("difficulty {} di luar rentang 1-5", d),
            });
        }
    }

    use crate::models::QuestionType::*;
    match q.question_type {
        MultipleChoice => validate_multiple_choice(q, errors),
        MultipleChoiceComplex => validate_multiple_choice_complex(q, errors),
        TrueFalse => validate_true_false(q, errors),
        ShortAnswer => validate_short_answer(q, errors),
        ComplexFill => validate_complex_fill(q, errors),
        Matching => validate_matching(q, errors),
        Ordering => validate_ordering(q, errors),
        Reading => validate_reading(q, errors),
        Flashcard => validate_flashcard(q, errors),
        Hotspot => validate_hotspot(q, errors),
        Unknown => errors.push(ValidationError::Question {
            qid: q.id.clone(),
            message: "tipe soal tidak dikenal".into(),
        }),
    }
}

fn err(q: &Question, msg: impl Into<String>) -> ValidationError {
    ValidationError::Question {
        qid: q.id.clone(),
        message: msg.into(),
    }
}

fn validate_multiple_choice(q: &Question, errors: &mut Vec<ValidationError>) {
    let choices = q.interaction.get("choices").and_then(|v| v.as_array());
    let correct = q.answer.get("correct_ids").and_then(|v| v.as_array());

    match (choices, correct) {
        (None, _) => errors.push(err(
            q,
            "multiple_choice: field interaction.choices wajib ada",
        )),
        (_, None) => errors.push(err(
            q,
            "multiple_choice: field answer.correct_ids wajib ada",
        )),
        (Some(ch), Some(co)) => {
            if ch.len() < 2 {
                errors.push(err(q, "multiple_choice: minimal 2 pilihan"));
            }
            if co.len() != 1 {
                errors.push(err(q, "multiple_choice: harus tepat 1 jawaban benar"));
            }
            let ids: Vec<String> = ch
                .iter()
                .filter_map(|c| c.get("id").and_then(|v| v.as_str()).map(String::from))
                .collect();
            for c in co {
                if let Some(id) = c.as_str() {
                    if !ids.contains(&id.to_string()) {
                        errors.push(err(
                            q,
                            format!("jawaban benar '{}' tidak ada di pilihan", id),
                        ));
                    }
                }
            }
        }
    }
}

fn validate_multiple_choice_complex(q: &Question, errors: &mut Vec<ValidationError>) {
    let choices = q.interaction.get("choices").and_then(|v| v.as_array());
    let correct = q.answer.get("correct_ids").and_then(|v| v.as_array());
    if choices.is_none() {
        errors.push(err(q, "multiple_choice_complex: interaction.choices wajib"));
    }
    if correct.is_none() {
        errors.push(err(q, "multiple_choice_complex: answer.correct_ids wajib"));
    } else if let Some(co) = correct {
        if co.is_empty() {
            errors.push(err(q, "multiple_choice_complex: minimal 1 jawaban benar"));
        }
    }
}

fn validate_true_false(q: &Question, errors: &mut Vec<ValidationError>) {
    let choices = q.interaction.get("choices").and_then(|v| v.as_array());
    let correct = q.answer.get("correct_ids").and_then(|v| v.as_array());
    if choices.map(|c| c.len()).unwrap_or(0) != 2 {
        errors.push(err(q, "true_false: harus tepat 2 pilihan"));
    }
    if correct.map(|c| c.len()).unwrap_or(0) != 1 {
        errors.push(err(q, "true_false: harus tepat 1 jawaban benar"));
    }
}

fn validate_short_answer(q: &Question, errors: &mut Vec<ValidationError>) {
    let correct = q.answer.get("correct").and_then(|v| v.as_array());
    match correct {
        None => errors.push(err(q, "short_answer: answer.correct wajib ada")),
        Some(a) if a.is_empty() => errors.push(err(q, "short_answer: minimal 1 jawaban benar")),
        _ => {}
    }
}

fn validate_complex_fill(q: &Question, errors: &mut Vec<ValidationError>) {
    let text = q.text_content();
    if !text.contains("{{") {
        errors.push(err(
            q,
            "complex_fill: content harus memuat placeholder {{n}}",
        ));
    }
    let blanks = q.answer.get("blanks").and_then(|v| v.as_array());
    match blanks {
        None => errors.push(err(q, "complex_fill: answer.blanks wajib ada")),
        Some(b) if b.is_empty() => errors.push(err(q, "complex_fill: blanks minimal 1")),
        _ => {}
    }
}

fn validate_matching(q: &Question, errors: &mut Vec<ValidationError>) {
    let left = q.interaction.get("left").and_then(|v| v.as_array());
    let right = q.interaction.get("right").and_then(|v| v.as_array());
    let pairs = q.answer.get("pairs").and_then(|v| v.as_array());
    if left.is_none() || right.is_none() {
        errors.push(err(
            q,
            "matching: interaction.left dan interaction.right wajib",
        ));
        return;
    }
    if pairs.is_none() {
        errors.push(err(q, "matching: answer.pairs wajib"));
        return;
    }
    if left.unwrap().len() != right.unwrap().len() {
        errors.push(err(q, "matching: jumlah left dan right harus sama"));
    }
}

fn validate_ordering(q: &Question, errors: &mut Vec<ValidationError>) {
    let items = q.interaction.get("items").and_then(|v| v.as_array());
    let order = q.answer.get("correct_order").and_then(|v| v.as_array());
    if items.is_none() {
        errors.push(err(q, "ordering: interaction.items wajib"));
    }
    if order.is_none() {
        errors.push(err(q, "ordering: answer.correct_order wajib"));
    }
    if let (Some(it), Some(or)) = (items, order) {
        if it.len() < 2 {
            errors.push(err(q, "ordering: minimal 2 item"));
        }
        if it.len() != or.len() {
            errors.push(err(
                q,
                "ordering: jumlah items harus sama dengan correct_order",
            ));
        }
    }
}

fn validate_reading(q: &Question, errors: &mut Vec<ValidationError>) {
    let subs = q
        .interaction
        .get("sub_questions")
        .and_then(|v| v.as_array());
    // Beberapa format menaruh sub_questions di root question, bukan interaction.
    let subs = subs.or_else(|| q.answer.get("sub_questions").and_then(|v| v.as_array()));
    match subs {
        None => errors.push(err(q, "reading: sub_questions wajib ada")),
        Some(s) if s.is_empty() => errors.push(err(q, "reading: minimal 1 sub_question")),
        _ => {}
    }
}

fn validate_flashcard(q: &Question, errors: &mut Vec<ValidationError>) {
    let front = q.interaction.get("front");
    let back = q.interaction.get("back");
    if front.is_none() {
        errors.push(err(q, "flashcard: interaction.front wajib"));
    }
    if back.is_none() {
        errors.push(err(q, "flashcard: interaction.back wajib"));
    }
}

fn validate_hotspot(q: &Question, errors: &mut Vec<ValidationError>) {
    let regions = q.interaction.get("regions").and_then(|v| v.as_array());
    let correct = q
        .answer
        .get("correct_region_ids")
        .and_then(|v| v.as_array());
    match regions {
        None => errors.push(err(q, "hotspot: interaction.regions wajib")),
        Some(r) if r.is_empty() => errors.push(err(q, "hotspot: minimal 1 region")),
        _ => {}
    }
    if correct.is_none() {
        errors.push(err(q, "hotspot: answer.correct_region_ids wajib"));
    }
}

/// Cek apakah ContentBlock valid (src tidak mengandung path traversal).
pub fn validate_content_block(block: &ContentBlock) -> Result<(), String> {
    match block {
        ContentBlock::Image { src } => check_path(src),
        ContentBlock::Audio { src, .. } => check_path(src),
        _ => Ok(()),
    }
}

fn check_path(p: &str) -> Result<(), String> {
    if p.contains("..") || p.starts_with('/') || p.starts_with('\\') {
        return Err(format!("path tidak valid: {}", p));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{Author, Package, PackageType, QuestionType, Step, StepType};
    use serde_json::json;

    fn mk_question(
        id: &str,
        qtype: QuestionType,
        interaction: serde_json::Value,
        answer: serde_json::Value,
    ) -> Question {
        Question {
            id: id.into(),
            question_type: qtype,
            bobot: 1.0,
            difficulty: None,
            tags: vec![],
            content: vec![],
            interaction,
            answer,
            explanation: None,
            media: None,
            hint: None,
        }
    }

    #[test]
    fn multiple_choice_valid() {
        let q = mk_question(
            "q1",
            QuestionType::MultipleChoice,
            json!({"choices":[
                {"id":"A","content":[{"kind":"text","value":"a"}]},
                {"id":"B","content":[{"kind":"text","value":"b"}]}
            ]}),
            json!({"correct_ids":["A"]}),
        );
        let mut errs = vec![];
        validate_question(&q, &mut errs);
        assert!(errs.is_empty(), "{:?}", errs);
    }

    #[test]
    fn multiple_choice_no_correct() {
        let q = mk_question(
            "q1",
            QuestionType::MultipleChoice,
            json!({"choices":[{"id":"A"},{"id":"B"}]}),
            json!({"correct_ids":[]}),
        );
        let mut errs = vec![];
        validate_question(&q, &mut errs);
        assert!(!errs.is_empty());
    }

    #[test]
    fn short_answer_valid() {
        let q = mk_question(
            "q1",
            QuestionType::ShortAnswer,
            json!({}),
            json!({"correct":["Jakarta"]}),
        );
        let mut errs = vec![];
        validate_question(&q, &mut errs);
        assert!(errs.is_empty());
    }

    #[test]
    fn flashcard_valid() {
        let q = mk_question(
            "fc1",
            QuestionType::Flashcard,
            json!({"front":[{"kind":"text","value":"学习"}],"back":[{"kind":"text","value":"belajar"}]}),
            json!({}),
        );
        let mut errs = vec![];
        validate_question(&q, &mut errs);
        assert!(errs.is_empty());
    }

    #[test]
    fn matching_valid() {
        let q = mk_question(
            "m1",
            QuestionType::Matching,
            json!({"left":[{"id":"L1","content":[]}],"right":[{"id":"R1","content":[]}]}),
            json!({"pairs":[{"left":"L1","right":"R1"}]}),
        );
        let mut errs = vec![];
        validate_question(&q, &mut errs);
        assert!(errs.is_empty(), "{:?}", errs);
    }

    #[test]
    fn package_missing_id() {
        let pkg = Package {
            id: "".into(),
            nama: "Test".into(),
            versi: "1.0.0".into(),
            tipe: PackageType::Soal,
            deskripsi: None,
            bahasa: None,
            tags: vec![],
            author: Author::default(),
            crypto: Default::default(),
            alur: vec![Step {
                jenis: StepType::Soal,
                path: "soal/a.jsonl".into(),
                title: None,
            }],
        };
        let errs = validate_package(&pkg, &[vec![]]).unwrap_err();
        assert!(errs
            .iter()
            .any(|e| matches!(e, ValidationError::Package { .. })));
    }
}
