import { useEffect, useState } from 'react';
import type { QuestionProps } from './types';

function extractText(blocks: { kind: string; value?: string }[]): string {
  return blocks
    .map((b) => (b.kind === 'text' || b.kind === 'code' ? b.value ?? '' : ''))
    .join(' ');
}

export function ComplexFill({
  question,
  userAnswer,
  submitted,
  isCorrect,
  onChange,
  onSubmit,
  disabled,
}: QuestionProps) {
  const template = extractText(question.content);
  const parts = template.split(/(\{\{\d+\}\})/);
  const [blanks, setBlanks] = useState<Record<string, string>>(
    userAnswer?.kind === 'blanks' ? userAnswer.blanks : {},
  );

  useEffect(() => {
    if (userAnswer?.kind === 'blanks') setBlanks(userAnswer.blanks);
    else setBlanks({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const update = (id: string, value: string) => {
    const next = { ...blanks, [id]: value };
    setBlanks(next);
    onChange({ kind: 'blanks', blanks: next });
  };

  const allFilled = (() => {
    for (const m of template.matchAll(/\{\{(\d+)\}\}/g)) {
      if (!blanks[m[1]]?.trim()) return false;
    }
    return true;
  })();

  return (
    <>
      <div className="complex-fill-text">
        {parts.map((part, i) => {
          const m = part.match(/\{\{(\d+)\}\}/);
          if (m) {
            const id = m[1];
            return (
              <input
                key={i}
                type="text"
                className="inline-input"
                disabled={submitted || disabled}
                value={blanks[id] ?? ''}
                onChange={(e) => update(id, e.target.value)}
              />
            );
          }
          return <span key={i}>{part}</span>;
        })}
      </div>
      {!submitted && (
        <button
          className="btn btn-primary btn-block"
          style={{ marginTop: 16 }}
          disabled={!allFilled || disabled}
          onClick={onSubmit}
        >
          Periksa Jawaban
        </button>
      )}
    </>
  );
}
