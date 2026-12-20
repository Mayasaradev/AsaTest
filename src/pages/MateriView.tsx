import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api/tauri';
import { Markdown } from '../components/Markdown';
import { AppBar } from '../components/AppBar';

interface Props {
  packageId: string;
  stepId: number;
  title: string;
}

export function MateriView({ packageId, stepId, title }: Props) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [content, setContent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .readStepFile(packageId, stepId)
      .then(setContent)
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, [packageId, stepId]);

  return (
    <div className="app-shell">
      <AppBar title={title} onBack={() => navigate(-1)} />
      <div className="content">
        {loading && <p>{t('home.loading')}</p>}
        {error && <div className="error-box">Gagal memuat materi: {error}</div>}
        {content != null && <Markdown>{content}</Markdown>}
      </div>
      {content != null && (
        <div
          style={{
            padding: 16,
            borderTop: '1px solid var(--hairline)',
            background: 'var(--surface-card)',
            position: 'sticky',
            bottom: 0,
          }}
        >
          <button
            className="btn btn-primary btn-block"
            onClick={() => navigate(`/package/${packageId}`, { replace: true })}
          >
            Selesai, kembali ke daftar
          </button>
        </div>
      )}
    </div>
  );
}
