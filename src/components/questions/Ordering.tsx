import { useEffect, useState } from 'react';
import type { ContentBlock } from '../../lib/types';
import type { QuestionProps } from './types';

interface OrderingItem {
  id: string;
  content: ContentBlock[];
}

function blockText(blocks: ContentBlock[]): string {
  return blocks.map((b) => (b.kind === 'text' ? b.value ?? '' : '')).join(' ');
}

export function Ordering({
  question,
  userAnswer,
  submitted,
  isCorrect,
  onChange,
  onSubmit,
  disabled,
}: QuestionProps) {
  const items = ((question.interaction.items as OrderingItem[] | undefined) ?? []);
  const correctOrder = ((question.answer.correct_order as string[] | undefined) ?? []);
  const [order, setOrder] = useState<string[]>(
    userAnswer?.kind === 'order' ? userAnswer.order : items.map((i) => i.id),
  );

  useEffect(() => {
    if (userAnswer?.kind === 'order') setOrder(userAnswer.order);
    else setOrder(items.map((i) => i.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const move = (id: string, delta: number) => {
    if (submitted || disabled) return;
    const idx = order.indexOf(id);
    const newIdx = idx + delta;
    if (newIdx < 0 || newIdx >= order.length) return;
    const next = [...order];
    [next[idx], next[newIdx]] = [next[newIdx], next[idx]];
    setOrder(next);
    onChange({ kind: 'order', order: next });
  };

  const byId = new Map(items.map((i) => [i.id, i]));

  return (
    <>
      <div style={{ fontSize: 13, color: 'var(--on-surface-variant)', marginBottom: 8 }}>
        Gunakan tombol panah untuk mengurutkan
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {order.map((id, idx) => {
          const item = byId.get(id);
          if (!item) return null;
          const isPosCorrect = submitted && correctOrder[idx] === id;
          const isPosWrong = submitted && correctOrder[idx] !== id;
          let cls = 'ordering-item';
          if (isPosCorrect) cls += ' correct';
          if (isPosWrong) cls += ' wrong';
          return (
            <div key={id} className={cls}>
              <div className="ordering-num">{idx + 1}</div>
              <div style={{ flex: 1 }}>{blockText(item.content)}</div>
              {!submitted && (
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    className="icon-btn"
                    disabled={idx === 0 || disabled}
                    onClick={() => move(id, -1)}
                    aria-label="Naik"
                  >
                    ↑
                  </button>
                  <button
                    className="icon-btn"
                    disabled={idx === order.length - 1 || disabled}
                    onClick={() => move(id, 1)}
                    aria-label="Turun"
                  >
                    ↓
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {!submitted && (
        <button
          className="btn btn-primary btn-block"
          style={{ marginTop: 16 }}
          disabled={disabled}
          onClick={onSubmit}
        >
          Periksa Jawaban
        </button>
      )}
    </>
  );
}
