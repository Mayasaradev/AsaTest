import type { ContentBlock } from '../../lib/types';
import type { QuestionProps } from './types';

interface Choice {
  id: string;
  content: ContentBlock[];
}

function blockText(blocks: ContentBlock[]): string {
  return blocks
    .map((b) => (b.kind === 'text' || b.kind === 'code' ? b.value ?? '' : ''))
    .join(' ')
    .trim();
}

export function MultipleChoice({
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
  const picked = (userAnswer?.kind === 'picked' && userAnswer.picked.length > 0)
    ? userAnswer.picked[0]
    : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {choices.map((c) => {
        const selected = picked === c.id;
        const isCorrectOpt = correctIds.has(c.id);

        let cls = 'mc-option';
        if (selected && !submitted) cls += ' selected';
        if (submitted) {
          if (isCorrectOpt) cls += ' correct';
          else if (selected) cls += ' wrong';
        }

        const handleClick = () => {
          if (submitted || disabled) return;
          onChange({ kind: 'picked', picked: [c.id] });
          onSubmit();
        };

        return (
          <div
            key={c.id}
            className={cls}
            onClick={handleClick}
            role="button"
            tabIndex={submitted || disabled ? -1 : 0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') handleClick();
            }}
          >
            <div className="mc-id">{c.id}</div>
            <div style={{ flex: 1 }}>{blockText(c.content)}</div>
            {submitted && isCorrectOpt && <span className="mc-tag">✓</span>}
            {submitted && selected && !isCorrectOpt && <span className="mc-tag mc-tag-wrong">✗</span>}
          </div>
        );
      })}
    </div>
  );
}
