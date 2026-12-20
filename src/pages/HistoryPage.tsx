import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  deleteAttemptThunk,
  fetchAttempts,
} from '../store/slices/attemptsSlice';
import { AppBar } from '../components/AppBar';
import { BottomNav } from '../components/BottomNav';

export function HistoryPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { list, loading, error } = useAppSelector((s) => s.attempts);

  useEffect(() => {
    dispatch(fetchAttempts());
  }, [dispatch]);

  return (
    <div className="app-shell">
      <AppBar title={t('nav.history')} />
      <div className="content">
        {loading && <p>{t('home.loading')}</p>}
        {error && <div className="error-box">{error}</div>}

        {!loading && list.length === 0 && (
          <div className="empty-state">Belum ada riwayat.</div>
        )}

        {list.map((a) => {
          const pct = Math.round(a.percentage);
          const good = pct >= 70;
          return (
            <div
              key={a.id}
              className="card"
              style={{
                marginBottom: 8,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: good
                    ? 'var(--success-container)'
                    : 'var(--error-container)',
                  color: good ? 'var(--success)' : 'var(--error)',
                  fontWeight: 700,
                  fontSize: 14,
                  flexShrink: 0,
                }}
              >
                {pct}%
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{a.package_title}</div>
                <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                  {a.step_title && `${a.step_title} · `}
                  {new Date(a.started_at).toLocaleString()}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <button
                  className="icon-btn"
                  onClick={() => navigate(`/result?attempt=${a.id}`)}
                  aria-label="Lihat hasil"
                >
                  👁
                </button>
                <button
                  className="icon-btn"
                  onClick={() => {
                    if (confirm(`Hapus riwayat "${a.package_title}"?`)) {
                      dispatch(deleteAttemptThunk(a.id));
                    }
                  }}
                  aria-label="Hapus"
                >
                  🗑
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <BottomNav />
    </div>
  );
}
