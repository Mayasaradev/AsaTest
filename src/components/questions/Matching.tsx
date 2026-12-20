import type { ReactElement } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { ContentBlock } from '../../lib/types';
import type { QuestionProps } from './types';

interface MatchItem {
  id: string;
  content: ContentBlock[];
}

function blockText(blocks: ContentBlock[]): string {
  return blocks.map((b) => (b.kind === 'text' ? b.value ?? '' : '')).join(' ');
}

export function Matching({
  question,
  userAnswer,
  submitted,
  onChange,
  onSubmit,
  disabled,
}: QuestionProps) {
  const left = ((question.interaction.left as MatchItem[] | undefined) ?? []);
  const right = ((question.interaction.right as MatchItem[] | undefined) ?? []);
  const correctPairs = ((question.answer.pairs as { left: string; right: string }[] | undefined) ?? []);

  const [pairs, setPairs] = useState<Record<string, string>>(
    userAnswer?.kind === 'pairs' ? userAnswer.pairs : {},
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const leftRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const rightRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragStateRef = useRef<{
    side: 'left' | 'right';
    id: string;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    if (userAnswer?.kind === 'pairs') setPairs(userAnswer.pairs);
    else setPairs({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const relCoord = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    return {
      x: clientX - (rect?.left ?? 0),
      y: clientY - (rect?.top ?? 0),
    };
  };

  const onPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    side: 'left' | 'right',
    id: string,
  ) => {
    if (submitted || disabled) return;
    const target = e.currentTarget;
    const rect = target.getBoundingClientRect();
    const containerRect = containerRef.current?.getBoundingClientRect();
    if (!containerRect) return;
    const startX = (side === 'left' ? rect.right : rect.left) - containerRect.left;
    const startY = rect.top + rect.height / 2 - containerRect.top;
    const cur = relCoord(e.clientX, e.clientY);
    dragStateRef.current = {
      side,
      id,
      startX,
      startY,
      curX: cur.x,
      curY: cur.y,
    };
    target.setPointerCapture(e.pointerId);
    forceUpdate((n) => n + 1);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current) return;
    const cur = relCoord(e.clientX, e.clientY);
    dragStateRef.current.curX = cur.x;
    dragStateRef.current.curY = cur.y;
    forceUpdate((n) => n + 1);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st) return;
    const { x, y } = relCoord(e.clientX, e.clientY);
    const targets = st.side === 'left' ? rightRefs.current : leftRefs.current;
    let targetId: string | null = null;
    for (const [id, el] of Object.entries(targets)) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const cRect = containerRef.current?.getBoundingClientRect();
      if (!cRect) continue;
      const rx = r.left - cRect.left;
      const ry = r.top - cRect.top;
      if (x >= rx && x <= rx + r.width && y >= ry && y <= ry + r.height) {
        targetId = id;
        break;
      }
    }
    const next = { ...pairs };
    if (targetId) {
      if (st.side === 'left') {
        // clear any existing left that pairs to this right, or this left's pair
        for (const [l, r] of Object.entries(next)) {
          if (r === targetId) delete next[l];
        }
        next[st.id] = targetId;
      } else {
        // st.id is right; find left being pulled to this right
        // If this right is already paired, remove it
        for (const [l, r] of Object.entries(next)) {
          if (r === st.id) delete next[l];
        }
        next[targetId] = st.id;
      }
      setPairs(next);
      onChange({ kind: 'pairs', pairs: next });
    }
    dragStateRef.current = null;
    forceUpdate((n) => n + 1);
  };

  const onPointerCancel = () => {
    dragStateRef.current = null;
    forceUpdate((n) => n + 1);
  };

  const allPaired = left.every((l) => pairs[l.id]);

  // static lines
  const lines: ReactElement[] = [];
  const cRect = containerRef.current?.getBoundingClientRect();
  if (cRect) {
    for (const [l, r] of Object.entries(pairs)) {
      const lEl = leftRefs.current[l];
      const rEl = rightRefs.current[r];
      if (!lEl || !rEl) continue;
      const lRect = lEl.getBoundingClientRect();
      const rRect = rEl.getBoundingClientRect();
      const x1 = lRect.right - cRect.left;
      const y1 = lRect.top + lRect.height / 2 - cRect.top;
      const x2 = rRect.left - cRect.left;
      const y2 = rRect.top + rRect.height / 2 - cRect.top;
      let stroke = 'var(--primary)';
      if (submitted) {
        const expected = correctPairs.find((cp) => cp.left === l);
        stroke = expected && expected.right === r ? 'var(--success)' : 'var(--error)';
      }
      lines.push(
        <line
          key={`${l}-${r}`}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={stroke}
          strokeWidth={2.5}
          strokeLinecap="round"
        />,
      );
    }
  }

  const drag = dragStateRef.current;
  const dragLine = drag ? (
    <line
      x1={drag.startX}
      y1={drag.startY}
      x2={drag.curX}
      y2={drag.curY}
      stroke="var(--primary)"
      strokeWidth={2}
      strokeDasharray="6 4"
      pointerEvents="none"
    />
  ) : null;

  return (
    <>
      {!submitted && (
        <div style={{ fontSize: 13, color: 'var(--on-surface-variant)', marginBottom: 12 }}>
          Tarik tali dari kiri ke kanan atau sebaliknya untuk menjodohkan. Tarik ulang untuk mengubah.
        </div>
      )}
      <div ref={containerRef} style={{ position: 'relative', padding: '8px 0' }}>
        <svg
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            overflow: 'visible',
            zIndex: 1,
          }}
        >
          {lines}
          {dragLine}
        </svg>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 32,
            position: 'relative',
            zIndex: 2,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {left.map((item) => {
              const isPaired = !!pairs[item.id];
              const expected = correctPairs.find((cp) => cp.left === item.id);
              const correct = submitted && expected && pairs[item.id] === expected.right;
              const wrong = submitted && !correct;
              const cls =
                'matching-item' +
                (isPaired && !submitted ? ' matched' : '') +
                (correct ? ' correct' : '') +
                (wrong ? ' wrong' : '');
              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    leftRefs.current[item.id] = el;
                  }}
                  className={cls}
                  onPointerDown={(e) => onPointerDown(e, 'left', item.id)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerCancel}
                >
                  {blockText(item.content)}
                </div>
              );
            })}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {right.map((item) => {
              const pairedFromLeft = Object.entries(pairs).find(([, r]) => r === item.id)?.[0];
              const isPaired = !!pairedFromLeft;
              const expected = correctPairs.find((cp) => cp.right === item.id);
              const correct = submitted && expected && pairedFromLeft === expected.left;
              const wrong = submitted && !correct;
              const cls =
                'matching-item' +
                (isPaired && !submitted ? ' matched' : '') +
                (correct ? ' correct' : '') +
                (wrong ? ' wrong' : '');
              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    rightRefs.current[item.id] = el;
                  }}
                  className={cls}
                  onPointerDown={(e) => onPointerDown(e, 'right', item.id)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerCancel}
                >
                  {blockText(item.content)}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {!submitted && (
        <button
          className="btn btn-primary btn-block"
          style={{ marginTop: 16 }}
          disabled={!allPaired || disabled}
          onClick={onSubmit}
        >
          Periksa Jawaban
        </button>
      )}
    </>
  );
}
