use crate::scoring::{normalize_answer, typo_threshold};

/// Levenshtein distance (edit distance) antara dua string.
/// Kompleksitas: O(m*n) waktu, O(n) memori (dynamic programming 2-baris).
pub fn levenshtein(a: &str, b: &str) -> usize {
    let a_chars: Vec<char> = a.chars().collect();
    let b_chars: Vec<char> = b.chars().collect();

    if a_chars.is_empty() {
        return b_chars.len();
    }
    if b_chars.is_empty() {
        return a_chars.len();
    }

    let mut previous: Vec<usize> = (0..=b_chars.len()).collect();
    let mut current = vec![0usize; b_chars.len() + 1];

    for (i, ca) in a_chars.iter().enumerate() {
        current[0] = i + 1;
        for (j, cb) in b_chars.iter().enumerate() {
            let cost = if ca == cb { 0 } else { 1 };
            let insert = current[j] + 1;
            let delete = previous[j + 1] + 1;
            let substitute = previous[j] + cost;
            current[j + 1] = insert.min(delete).min(substitute);
        }
        std::mem::swap(&mut previous, &mut current);
    }

    previous[b_chars.len()]
}

/// Cek apakah jawaban user benar untuk tipe short_answer.
/// Aturan: case-insensitive, trim, abaikan tanda baca, toleransi typo
/// berdasarkan panjang jawaban benar.
pub fn is_short_answer_correct(user_answer: &str, correct_answers: &[String]) -> bool {
    let normalized_user = normalize_answer(user_answer);
    if normalized_user.is_empty() {
        return false;
    }

    for correct in correct_answers {
        let normalized_correct = normalize_answer(correct);
        if normalized_correct.is_empty() {
            continue;
        }
        if normalized_user == normalized_correct {
            return true;
        }
        let threshold = typo_threshold(normalized_correct.chars().count());
        if threshold > 0 && levenshtein(&normalized_user, &normalized_correct) <= threshold {
            return true;
        }
    }
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn levenshtein_basic() {
        assert_eq!(levenshtein("kucing", "kucing"), 0);
        assert_eq!(levenshtein("kucing", "kucin"), 1);
        assert_eq!(levenshtein("kucing", "anjing"), 3);
        assert_eq!(levenshtein("", "abc"), 3);
        assert_eq!(levenshtein("abc", ""), 3);
    }

    #[test]
    fn short_answer_exact_case_insensitive() {
        let correct = vec!["Jakarta".to_string()];
        assert!(is_short_answer_correct("jakarta", &correct));
        assert!(is_short_answer_correct("  JAKARTA  ", &correct));
        assert!(is_short_answer_correct("Jakarta.", &correct));
    }

    #[test]
    fn short_answer_typo_tolerance() {
        let correct = vec!["kucing".to_string()];
        assert!(is_short_answer_correct("kucin", &correct));
        assert!(is_short_answer_correct("kucing", &correct));
        assert!(!is_short_answer_correct("anjing", &correct));
    }

    #[test]
    fn short_answer_short_no_typo_tolerance() {
        let correct = vec!["abc".to_string()];
        assert!(!is_short_answer_correct("abd", &correct));
        assert!(is_short_answer_correct("abc", &correct));
    }

    #[test]
    fn short_answer_empty() {
        let correct = vec!["jakarta".to_string()];
        assert!(!is_short_answer_correct("", &correct));
        assert!(!is_short_answer_correct("   ", &correct));
    }
}
