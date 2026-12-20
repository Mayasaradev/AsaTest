import { useEffect, useState } from 'react';
import type { QuestionProps } from './types';

export function ShortAnswer({
  question,
  userAnswer,
  submitted,
  isCorrect,
  onChange,
  onSubmit,
  disabled,
}: QuestionProps) {
  const [text, setText] = useState(
    userAnswer?.kind === 'text' ? userAnswer.text : '',
  );

  useEffect(() => {
    if (userAnswer?.kind === 'text' && userAnswer.text !== text) {
      setText(userAnswer.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const submit = () => {
    if (submitted || disabled || !text.trim()) return;
    onChange({ kind: 'text', text: text.trim() });
    onSubmit();
  };

  return (
    <>
      <input
        type="text"
        className="text-input"
        placeholder="Ketik jawaban..."
        value={text}
        disabled={submitted || disabled}
        onChange={(e) => {
          setText(e.target.value);
          onChange({ kind: 'text', text: e.target.value });
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit();
        }}
      />
      {!submitted && (
        <button
          className="btn btn-primary btn-block"
          style={{ marginTop: 16 }}
          disabled={!text.trim() || disabled}
          onClick={submit}
        >
          Periksa Jawaban
        </button>
      )}
    </>
  );
}
