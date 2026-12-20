use crate::models::{Question, QuestionType};
use crate::scoring::levenshtein::is_short_answer_correct;
use serde_json::Value;

/// Skor satu jawaban berdasarkan tipenya.
/// `user_answer` adalah JSON yang dikirim frontend, format tergantung tipe.
/// Aturan lengkap ada di PRD bagian "Penilaian".
pub fn check_answer(q: &Question, user_answer: &Value) -> bool {
    match q.question_type {
        QuestionType::MultipleChoice | QuestionType::TrueFalse => {
            check_picked_single(q, user_answer)
        }
        QuestionType::MultipleChoiceComplex => check_picked_multi(q, user_answer),
        QuestionType::ShortAnswer => check_short(q, user_answer),
        QuestionType::ComplexFill => check_complex_fill(q, user_answer),
        QuestionType::Matching => check_matching(q, user_answer),
        QuestionType::Ordering => check_ordering(q, user_answer),
        QuestionType::Reading => check_reading(q, user_answer),
        QuestionType::Flashcard | QuestionType::Hotspot | QuestionType::Unknown => false,
    }
}

fn as_str_vec(v: Option<&Value>, key: &str) -> Vec<String> {
    v.and_then(|val| val.get(key))
        .and_then(|val| val.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|x| x.as_str().map(String::from))
                .collect()
        })
        .unwrap_or_default()
}

fn sorted(mut v: Vec<String>) -> Vec<String> {
    v.sort();
    v
}

fn check_picked_single(q: &Question, ua: &Value) -> bool {
    let correct = as_str_vec(Some(&q.answer), "correct_ids");
    let picked = as_str_vec(Some(ua), "picked");
    correct.len() == 1 && picked.len() == 1 && correct[0] == picked[0]
}

fn check_picked_multi(q: &Question, ua: &Value) -> bool {
    let correct = sorted(as_str_vec(Some(&q.answer), "correct_ids"));
    let picked = sorted(as_str_vec(Some(ua), "picked"));
    correct == picked
}

fn check_short(q: &Question, ua: &Value) -> bool {
    let correct = as_str_vec(Some(&q.answer), "correct");
    let text = ua.get("text").and_then(|v| v.as_str()).unwrap_or("");
    is_short_answer_correct(text, &correct)
}

fn check_complex_fill(q: &Question, ua: &Value) -> bool {
    let answer_blanks = match q.answer.get("blanks").and_then(|v| v.as_array()) {
        Some(v) => v,
        None => return false,
    };
    let user_blanks = match ua.get("blanks").and_then(|v| v.as_object()) {
        Some(v) => v,
        None => return false,
    };
    if answer_blanks.len() != user_blanks.len() {
        return false;
    }
    for blank in answer_blanks {
        let bid = match blank.get("id").and_then(|v| v.as_str()) {
            Some(s) => s,
            None => return false,
        };
        let correct_list = as_str_vec(Some(blank), "correct");
        let user_text = match user_blanks.get(bid).and_then(|v| v.as_str()) {
            Some(s) => s,
            None => return false,
        };
        if !is_short_answer_correct(user_text, &correct_list) {
            return false;
        }
    }
    true
}

fn check_matching(q: &Question, ua: &Value) -> bool {
    let correct_pairs = match q.answer.get("pairs").and_then(|v| v.as_array()) {
        Some(v) => v,
        None => return false,
    };
    let user_pairs = match ua.get("pairs").and_then(|v| v.as_object()) {
        Some(v) => v,
        None => return false,
    };
    if correct_pairs.len() != user_pairs.len() {
        return false;
    }
    for p in correct_pairs {
        let left = match p.get("left").and_then(|v| v.as_str()) {
            Some(s) => s,
            None => return false,
        };
        let right = match p.get("right").and_then(|v| v.as_str()) {
            Some(s) => s,
            None => return false,
        };
        match user_pairs.get(left).and_then(|v| v.as_str()) {
            Some(v) if v == right => continue,
            _ => return false,
        }
    }
    true
}

fn check_ordering(q: &Question, ua: &Value) -> bool {
    let correct = as_str_vec(Some(&q.answer), "correct_order");
    let user = as_str_vec(Some(ua), "order");
    if correct.len() != user.len() {
        return false;
    }
    correct.iter().zip(user.iter()).all(|(a, b)| a == b)
}

fn check_reading(q: &Question, ua: &Value) -> bool {
    let subs_val = match q
        .interaction
        .get("sub_questions")
        .and_then(|v| v.as_array())
    {
        Some(v) => v,
        None => return false,
    };
    let user_subs = match ua.get("subs").and_then(|v| v.as_object()) {
        Some(v) => v,
        None => return false,
    };
    if subs_val.len() != user_subs.len() {
        return false;
    }
    for sub_val in subs_val {
        let sub_q: Question = match serde_json::from_value(sub_val.clone()) {
            Ok(q) => q,
            Err(_) => return false,
        };
        let sub_ans = match user_subs.get(&sub_q.id) {
            Some(a) => a,
            None => return false,
        };
        if !check_answer(&sub_q, sub_ans) {
            return false;
        }
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::QuestionType;
    use serde_json::json;

    fn mk(id: &str, t: QuestionType, int_: Value, ans: Value) -> Question {
        Question {
            id: id.into(),
            question_type: t,
            bobot: 1.0,
            difficulty: None,
            tags: vec![],
            content: vec![],
            interaction: int_,
            answer: ans,
            explanation: None,
            media: None,
            hint: None,
        }
    }

    #[test]
    fn mc_single() {
        let q = mk(
            "q",
            QuestionType::MultipleChoice,
            json!({}),
            json!({"correct_ids":["B"]}),
        );
        assert!(check_answer(&q, &json!({"picked":["B"]})));
        assert!(!check_answer(&q, &json!({"picked":["A"]})));
        assert!(!check_answer(&q, &json!({"picked":["A","B"]})));
    }

    #[test]
    fn mc_complex() {
        let q = mk(
            "q",
            QuestionType::MultipleChoiceComplex,
            json!({}),
            json!({"correct_ids":["A","B","D"]}),
        );
        assert!(check_answer(&q, &json!({"picked":["B","A","D"]})));
        assert!(!check_answer(&q, &json!({"picked":["A","B"]})));
    }

    #[test]
    fn short_fuzzy() {
        let q = mk(
            "q",
            QuestionType::ShortAnswer,
            json!({}),
            json!({"correct":["kucing"]}),
        );
        assert!(check_answer(&q, &json!({"text":"kucin"})));
        assert!(!check_answer(&q, &json!({"text":"anjing"})));
    }

    #[test]
    fn complex_fill() {
        let q = mk(
            "q",
            QuestionType::ComplexFill,
            json!({}),
            json!({
                "blanks":[
                    {"id":"1","correct":["Indonesia"]},
                    {"id":"2","correct":["Jakarta"]}
                ]
            }),
        );
        assert!(check_answer(
            &q,
            &json!({"blanks":{"1":"indonesia","2":"JAKARTA."}})
        ));
        assert!(!check_answer(
            &q,
            &json!({"blanks":{"1":"Indonesia","2":"Bandung"}})
        ));
    }

    #[test]
    fn matching() {
        let q = mk(
            "q",
            QuestionType::Matching,
            json!({}),
            json!({
                "pairs":[
                    {"left":"L1","right":"R1"},
                    {"left":"L2","right":"R2"}
                ]
            }),
        );
        assert!(check_answer(&q, &json!({"pairs":{"L1":"R1","L2":"R2"}})));
        assert!(!check_answer(&q, &json!({"pairs":{"L1":"R2","L2":"R1"}})));
    }

    #[test]
    fn ordering() {
        let q = mk(
            "q",
            QuestionType::Ordering,
            json!({}),
            json!({"correct_order":["I1","I2","I3"]}),
        );
        assert!(check_answer(&q, &json!({"order":["I1","I2","I3"]})));
        assert!(!check_answer(&q, &json!({"order":["I1","I3","I2"]})));
    }

    #[test]
    fn reading_all_correct() {
        let sub1 = json!({
            "id":"s1","type":"multiple_choice","bobot":1.0,
            "content":[], "interaction":{"choices":[]}, "answer":{"correct_ids":["A"]}
        });
        let sub2 = json!({
            "id":"s2","type":"short_answer","bobot":1.0,
            "content":[], "interaction":{}, "answer":{"correct":["hi"]}
        });
        let q = mk(
            "r",
            QuestionType::Reading,
            json!({"sub_questions":[sub1, sub2]}),
            json!({}),
        );
        assert!(check_answer(
            &q,
            &json!({"subs":{"s1":{"picked":["A"]},"s2":{"text":"hi"}}})
        ));
        assert!(!check_answer(
            &q,
            &json!({"subs":{"s1":{"picked":["B"]},"s2":{"text":"hi"}}})
        ));
    }
}
