import { useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  finishExercise,
  markSubmitted,
  nextQuestion,
  prevQuestion,
  resetExercise,
  selectCurrentQuestion,
  selectShuffledQuestions,
  setAnswer,
  startStep,
  submitAnswer,
} from '../store/slices/exerciseSlice';
import { AppBar } from '../components/AppBar';
import { QuestionDispatcher } from '../components/questions/QuestionDispatcher';
import { ContentBlocks } from '../components/ContentBlocks';
import { FlashcardUnlimited } from '../components/questions/FlashcardUnlimited';
import { MateriView } from './MateriView';
import type { UserAnswer } from '../lib/types';

export function StepPage() {
  const { stepId } = useParams<{ stepId: string }>();
  const [search] = useSearchParams();
  const packageId = search.get('pkg');
  const navigate = useNavigate();
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const exercise = useAppSelector((s) => s.exercise);

  useEffect(() => {
    if (!packageId || !stepId) return;
    dispatch(
      startStep({
        packageId,
        stepId: Number(stepId),
        shuffleQuestions: false,
        shuffleChoices: false,
      }),
    );
  }, [packageId, stepId, dispatch]);

  const currentQ = useAppSelector(selectCurrentQuestion);
  const ordered = useAppSelector(selectShuffledQuestions);

  if (exercise.status === 'loading' || exercise.status === 'idle') {
    return (
      <div className="app-shell">
        <AppBar title={t('home.loading')} onBack={() => navigate(-1)} />
        <div className="content">
          <p>{t('home.loading')}</p>
        </div>
      </div>
    );
  }

  if (exercise.status === 'error') {
    return (
      <div className="app-shell">
        <AppBar title="Error" onBack={() => navigate(-1)} />
        <div className="content">
          <div className="error-box">{exercise.error}</div>
        </div>
      </div>
    );
  }

  // Materi mode
  if (exercise.mode === 'materi' && exercise.packageId && exercise.step) {
    return (
      <MateriView
        packageId={exercise.packageId}
        stepId={exercise.step.id}
        title={exercise.step.title ?? 'Materi'}
      />
    );
  }

  // Flashcard mode
  if (exercise.mode === 'flashcard') {
    return (
      <div className="app-shell">
        <AppBar
          title={exercise.step?.title ?? 'Flashcard'}
          onBack={() => navigate(-1)}
        />
        <div className="content">
          <FlashcardUnlimited
            onExit={() => {
              dispatch(resetExercise());
              navigate(-1);
            }}
          />
        </div>
      </div>
    );
  }

  if (!currentQ) {
    return (
      <div className="app-shell">
        <AppBar title="?" onBack={() => navigate(-1)} />
        <div className="content">
          <div className="error-box">Soal tidak ditemukan.</div>
        </div>
      </div>
    );
  }

  const submitted = !!exercise.submitted[currentQ.id];
  const isCorrect = exercise.correctness[currentQ.id] ?? null;
  const userAnswer = exercise.answers[currentQ.id];

  const progress = ((exercise.currentIdx + 1) / ordered.length) * 100;
  const isLast = exercise.currentIdx === ordered.length - 1;

  const handleChange = (answer: UserAnswer) => {
    if (submitted) return;
    dispatch(setAnswer({ qid: currentQ.id, answer }));
  };

  const handleSubmit = async () => {
    if (submitted) return;
    const ans = exercise.answers[currentQ.id];
    if (!ans) return;
    const result = await dispatch(submitAnswer({ questionId: currentQ.id })).unwrap();
    dispatch(markSubmitted({ qid: currentQ.id, isCorrect: result.isCorrect }));
  };

  const handleNext = async () => {
    if (isLast) {
      const attempt = await dispatch(finishExercise()).unwrap();
      navigate(`/result?attempt=${attempt.id}`, { replace: true });
    } else {
      dispatch(nextQuestion());
    }
  };

  const handlePrev = () => dispatch(prevQuestion());
  const canAdvance = submitted;

  return (
    <div className="app-shell">
      <AppBar
        title={exercise.step?.title ?? 'Latihan'}
        onBack={() => navigate(-1)}
      />
      <div className="content">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 14,
            color: 'var(--on-surface-variant)',
            marginBottom: 8,
          }}
        >
          <span>
            Soal {exercise.currentIdx + 1} dari {ordered.length}
          </span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="question-progress-bar">
          <div className="question-progress-fill" style={{ width: `${progress}%` }} />
        </div>

        <div className="card">
          <div className="question-content">
            <ContentBlocks blocks={currentQ.content} />
          </div>

          {currentQ.hint && !submitted && (
            <details style={{ marginBottom: 12 }}>
              <summary
                style={{
                  cursor: 'pointer',
                  color: 'var(--on-surface-variant)',
                  fontSize: 13,
                }}
              >
                💡 Petunjuk
              </summary>
              <p style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
                {currentQ.hint}
              </p>
            </details>
          )}

          <QuestionDispatcher
            question={currentQ}
            userAnswer={userAnswer}
            submitted={submitted}
            isCorrect={isCorrect}
            onChange={handleChange}
            onSubmit={handleSubmit}
          />

          {submitted && (
            <div className={`feedback ${isCorrect ? 'correct' : 'wrong'}`}>
              <div className="feedback-title">
                {isCorrect ? 'Jawaban benar' : 'Jawaban belum tepat'}
              </div>
              {currentQ.explanation && (
                <div className="feedback-text">
                  <ContentBlocks blocks={currentQ.explanation} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {canAdvance && (
        <div
          style={{
            padding: 16,
            borderTop: '1px solid var(--hairline)',
            background: 'var(--surface-card)',
            display: 'flex',
            gap: 8,
            position: 'sticky',
            bottom: 0,
          }}
        >
          {exercise.currentIdx > 0 && (
            <button className="btn btn-outline" onClick={handlePrev}>
              ← Sebelumnya
            </button>
          )}
          <button
            className="btn btn-primary"
            style={{ flex: 1 }}
            onClick={handleNext}
          >
            {isLast ? 'Selesai' : 'Lanjut →'}
          </button>
        </div>
      )}
    </div>
  );
}
