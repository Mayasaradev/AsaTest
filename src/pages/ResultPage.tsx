import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchAttemptDetail } from '../store/slices/attemptsSlice';
import { AppBar } from '../components/AppBar';

export function ResultPage() {
  const [search] = useSearchParams();
  const attemptId = search.get('attempt');
  const navigate = useNavigate();
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { current } = useAppSelector((s) => s.attempts);

  useEffect(() => {
    if (attemptId) dispatch(fetchAttemptDetail(Number(attemptId)));
  }, [attemptId, dispatch]);

  if (!current) {
    return (
      <div className="app-shell">
        <AppBar title={t('result.title')} />
        <div className="content"><p>{t('home.loading')}</p></div>
      </div>
    );
  }

  const pct = Math.round(current.percentage);
  const good = pct >= 70;

  return (
    <div className="app-shell">
      <AppBar title={t('result.title')} />

      <div className="content">
        <div className={`score-display ${good ? 'good' : ''}`}>
          <div className="score-percentage">{pct}%</div>
          <div className="score-label">
            Skor {current.score.toFixed(1)} / {current.total.toFixed(1)} · {current.package_title}
          </div>
        </div>

        <div className="section-title">Review Jawaban</div>

        {current.answers.map((ans, idx) => (
          <div key={ans.question_id + idx} className="review-item">
            <div className="review-header">
              <div className={`review-icon ${ans.is_correct ? 'correct' : 'wrong'}`}>
                {ans.is_correct ? '✓' : '×'}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 500, fontSize: 14 }}>
                  Soal {idx + 1} · bobot {ans.bobot}
                </div>
                <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 4 }}>
                  Jawabanmu:{' '}
                  {ans.user_answer.kind === 'picked' && ans.user_answer.picked.join(', ')}
                  {ans.user_answer.kind === 'text' && ans.user_answer.text}
                  {ans.user_answer.kind === 'blanks' &&
                    Object.entries(ans.user_answer.blanks)
                      .map(([k, v]) => `${k}=${v}`)
                      .join(', ')}
                  {ans.user_answer.kind === 'pairs' &&
                    Object.entries(ans.user_answer.pairs)
                      .map(([k, v]) => `${k}→${v}`)
                      .join(', ')}
                  {ans.user_answer.kind === 'order' && ans.user_answer.order.join(' → ')}
                  {ans.user_answer.kind === 'subs' &&
                    Object.entries(ans.user_answer.subs)
                      .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
                      .join('; ')}
                  {ans.user_answer.kind === 'unanswered' && '(tidak dijawab)'}
                </div>
              </div>
            </div>
          </div>
        ))}

        <div style={{ marginTop: 24, display: 'flex', gap: 8 }}>
          <button
            className="btn btn-outline"
            style={{ flex: 1 }}
            onClick={() => navigate(-1)}
          >
            Kembali ke Paket
          </button>
        </div>
      </div>
    </div>
  );
}
