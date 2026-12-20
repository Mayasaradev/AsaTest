pub mod levenshtein;
pub mod types;

pub use levenshtein::{is_short_answer_correct, levenshtein};
pub use types::check_answer;

pub fn normalize_answer(raw: &str) -> String {
    let lower = raw.to_lowercase().trim().to_string();
    let no_punct: String = lower
        .chars()
        .filter(|c| c.is_alphanumeric() || c.is_whitespace())
        .collect();
    no_punct.split_whitespace().collect::<Vec<_>>().join(" ")
}

pub fn typo_threshold(answer_len: usize) -> usize {
    match answer_len {
        0..=3 => 0,
        4..=7 => 1,
        _ => 2,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_case_and_punct() {
        assert_eq!(normalize_answer("  Jakarta.  "), "jakarta");
        assert_eq!(normalize_answer("JAKARTA!!!"), "jakarta");
        assert_eq!(normalize_answer("New   York"), "new york");
    }

    #[test]
    fn threshold_adaptive() {
        assert_eq!(typo_threshold(2), 0);
        assert_eq!(typo_threshold(4), 1);
        assert_eq!(typo_threshold(10), 2);
    }
}
