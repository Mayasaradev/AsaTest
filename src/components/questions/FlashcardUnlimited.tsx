import { useAppDispatch, useAppSelector } from '../../store/hooks';
import {
  flipFlashcard,
  nextFlashcard,
  prevFlashcard,
  shuffleFlashcards,
} from '../../store/slices/exerciseSlice';
import type { ContentBlock } from '../../lib/types';

function blockText(blocks: ContentBlock[]): string {
  return blocks.map((b) => (b.kind === 'text' ? b.value ?? '' : '')).join(' ');
}

export function FlashcardUnlimited({ onExit }: { onExit: () => void }) {
  const dispatch = useAppDispatch();
  const { questions, flashcardOrder, flashcardIdx, flashcardFlipped } =
    useAppSelector((s) => s.exercise);

  if (questions.length === 0) {
    return (
      <div className="empty-state">
        <em>Tidak ada kartu.</em>
      </div>
    );
  }

  const realIdx = flashcardOrder[flashcardIdx % flashcardOrder.length];
  const card = questions[realIdx];
  const front = (card.interaction.front as ContentBlock[] | undefined) ?? [];
  const back = (card.interaction.back as ContentBlock[] | undefined) ?? [];

  const next = () => dispatch(nextFlashcard());
  const prev = () => dispatch(prevFlashcard());
  const flip = () => dispatch(flipFlashcard());
  const shuffle = () => dispatch(shuffleFlashcards());

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
          Kartu {flashcardIdx + 1} dari {questions.length} (loop)
        </span>
        <button className="icon-btn" onClick={onExit} aria-label="Keluar">
          ×
        </button>
      </div>

      <div
        className="flashcard-3d"
        onClick={flip}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') flip();
        }}
      >
        <div className={`flashcard-inner ${flashcardFlipped ? 'flipped' : ''}`}>
          <div className="flashcard-face flashcard-front">
            <div>{blockText(front)}</div>
          </div>
          <div className="flashcard-face flashcard-back">
            <div>{blockText(back)}</div>
          </div>
        </div>
      </div>

      <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 12 }}>
        {flashcardFlipped ? 'Ketuk lagi untuk kembali' : 'Ketuk kartu untuk membalik'}
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <button className="btn btn-outline" style={{ flex: 1 }} onClick={prev}>
          ⏮ Sebelumnya
        </button>
        <button className="btn btn-outline" style={{ flex: 1 }} onClick={shuffle}>
          🔀 Acak
        </button>
        <button className="btn btn-primary" style={{ flex: 1 }} onClick={next}>
          Berikutnya ⏭
        </button>
      </div>
    </>
  );
}
