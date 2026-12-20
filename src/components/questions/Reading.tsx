import { useEffect, useState } from 'react';
import type { Question, UserAnswer } from '../../lib/types';
import type { QuestionProps } from './types';
import { MultipleChoice } from './MultipleChoice';
import { ShortAnswer } from './ShortAnswer';

export function Reading({
  question,
  userAnswer,
  submitted,
  isCorrect,
  onChange,
  onSubmit,
  disabled,
}: QuestionProps) {
  const subs = ((question.interaction.sub_questions as Question[] | undefined) ?? []);
  const [subsState, setSubsState] = useState<Record<string, UserAnswer>>(
    userAnswer?.kind === 'subs' ? userAnswer.subs : {},
  );

  useEffect(() => {
    if (userAnswer?.kind === 'subs') setSubsState(userAnswer.subs);
    else setSubsState({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const updateSub = (subId: string, ans: UserAnswer) => {
    const next = { ...subsState, [subId]: ans };
    setSubsState(next);
    onChange({ kind: 'subs', subs: next });
  };

  const allAnswered = subs.every((sq) => {
    const a = subsState[sq.id];
    if (!a) return false;
    if (a.kind === 'picked') return a.picked.length > 0;
    if (a.kind === 'text') return a.text.trim().length > 0;
    return false;
  });

  return (
    <>
      {subs.map((sq, idx) => {
        const a = subsState[sq.id];
        const subCorrect = submitted && isCorrect != null
          ? // We don't have per-sub correctness here; pass through
            null
          : null;
        return (
          <div key={sq.id} style={{ marginBottom: 20 }}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>
              {idx + 1}.{' '}
              {sq.content.map((b, i) => (
                <span key={i}>{b.kind === 'text' ? b.value : ''}</span>
              ))}
            </div>
            {sq.type === 'multiple_choice' && (
              <MultipleChoice
                question={sq}
                userAnswer={a}
                submitted={submitted}
                isCorrect={subCorrect}
                onChange={(ans) => updateSub(sq.id, ans)}
                onSubmit={() => {}}
                disabled={disabled}
              />
            )}
            {sq.type === 'short_answer' && (
              <ShortAnswer
                question={sq}
                userAnswer={a}
                submitted={submitted}
                isCorrect={subCorrect}
                onChange={(ans) => updateSub(sq.id, ans)}
                onSubmit={() => {}}
                disabled={disabled}
              />
            )}
          </div>
        );
      })}
      {!submitted && (
        <button
          className="btn btn-primary btn-block"
          disabled={!allAnswered || disabled}
          onClick={onSubmit}
        >
          Periksa Jawaban
        </button>
      )}
    </>
  );
}
