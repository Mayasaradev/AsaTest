import type { ContentBlock } from '../../lib/types';
import type { QuestionProps } from './types';

interface Choice {
  id: string;
  content: ContentBlock[];
}

function blockText(blocks: ContentBlock[]): string {
  return blocks.map((b) => (b.kind === 'text' || b.kind === 'code' ? b.value ?? '' : '')).join(' ');
}

export function MultipleChoiceComplex({
  question,
  userAnswer,
  submitted,
  isCorrect,
  onChange,
  onSubmit,
  disabled,
}: QuestionProps) {
  const choices = ((question.interaction.choices as Choice[] | undefined) ?? []);
  const correctIds = new Set(((question.answer.correct_ids as string[] | undefined) ?? []));
  const picked = userAnswer?.kind === 'picked' ? userAnswer.picked : [];

  const toggle = (id: string) => {
    if (submitted || disabled) return;
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    onChange({ kind: 'picked', picked: next });
  };

  return (
    <>
      <div style={{ fontSize: 13, color: 'var(--on-surface-variant)', marginBottom: 8 }}>
        Pilih semua yang benar
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {choices.map((c) => {
          const selected = picked.includes(c.id);
          const isCorrectOpt = correctIds.has(c.id);

          let cls = 'mc-option';
          if (selected && !submitted) cls += ' selected';
          if (submitted) {
            if (isCorrectOpt) cls += ' correct';
            else if (selected) cls += ' wrong';
          }

          return (
            <div
              key={c.id}
              className={cls}
              onClick={() => toggle(c.id)}
              role="button"
              tabIndex={submitted || disabled ? -1 : 0}
            >
              <div className="mc-id">{c.id}</div>
              <div style={{ flex: 1 }}>{blockText(c.content)}</div>
              {selected && !submitted && <span className="mc-tag">✓</span>}
            </div>
          );
        })}
      </div>
      {!submitted && (
        <button
          className="btn btn-primary btn-block"
          style={{ marginTop: 16 }}
          disabled={picked.length === 0 || disabled}
          onClick={onSubmit}
        >
          Periksa Jawaban
        </button>
      )}
    </>
  );
}
