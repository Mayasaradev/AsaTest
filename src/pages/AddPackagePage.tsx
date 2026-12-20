import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import { readFile } from '@tauri-apps/plugin-fs';
import { api } from '../lib/api/tauri';
import { useAppDispatch } from '../store/hooks';
import { fetchPackages } from '../store/slices/packagesSlice';
import { pushToast } from '../store/slices/uiSlice';
import { AppBar } from '../components/AppBar';
import type { ValidateResult } from '../lib/types';

type Tab = 'zip' | 'url' | 'index' | 'paste';

const AI_PROMPT = `Buatkan latihan soal dalam format JSONL. Setiap baris adalah satu soal JSON.

Format:
{"id":"q1","type":"multiple_choice","bobot":1.0,"content":[{"kind":"text","value":"Pertanyaan"}],"interaction":{"choices":[{"id":"A","content":[{"kind":"text","value":"Opsi A"}]},{"id":"B","content":[{"kind":"text","value":"Opsi B"}]}]},"answer":{"correct_ids":["A"]},"explanation":[{"kind":"text","value":"Pembahasan"}]}

Tipe soal yang didukung: multiple_choice, multiple_choice_complex, true_false, short_answer, complex_fill, matching, ordering, reading, flashcard.

Balas HANYA dengan JSONL, satu soal per baris, tanpa penjelasan tambahan.`;

export function AddPackagePage() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('zip');

  return (
    <div className="app-shell">
      <AppBar title={t('home.add_package')} onBack={() => navigate(-1)} />
      <div className="content">
        <div style={{ display: 'flex', gap: 4, borderBottom: '2px solid var(--hairline)', marginBottom: 16, overflowX: 'auto' }}>
          {(['zip', 'url', 'index', 'paste'] as Tab[]).map((x) => (
            <button
              key={x}
              className={`chip ${tab === x ? 'active' : ''}`}
              style={{ border: 'none', borderBottom: tab === x ? '2px solid var(--primary)' : 'none', borderRadius: 0, background: 'transparent' }}
              onClick={() => setTab(x)}
            >
              {x === 'zip' && '📦 ZIP'}
              {x === 'url' && '🔗 URL GitHub'}
              {x === 'index' && '🗂 Index'}
              {x === 'paste' && '✍️ Paste JSONL'}
            </button>
          ))}
        </div>

        {tab === 'zip' && <ZipTab onSuccess={() => { dispatch(fetchPackages()); navigate('/home'); }} />}
        {tab === 'url' && <UrlTab onSuccess={() => { dispatch(fetchPackages()); navigate('/home'); }} />}
        {tab === 'index' && <IndexTab onSuccess={() => { dispatch(fetchPackages()); navigate('/home'); }} />}
        {tab === 'paste' && <PasteTab onSuccess={() => { dispatch(fetchPackages()); navigate('/home'); }} />}

        <div style={{ marginTop: 32, paddingTop: 16, borderTop: '1px solid var(--hairline)' }}>
          <button
            className="btn btn-outline btn-block"
            onClick={() => navigate('/editor')}
          >
            🎨 Buat Paket Baru dari Nol (Editor)
          </button>
        </div>
      </div>
    </div>
  );
}

function ZipTab({ onSuccess }: { onSuccess: () => void }) {
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const pick = async () => {
    setErrors([]);
    try {
      const path = await openDialog({ filters: [{ name: 'ZIP', extensions: ['zip'] }], multiple: false });
      if (!path) return;
      setLoading(true);
      const bytes = await readFile(path as string);
      await api.importFromZip(bytes);
      dispatch(pushToast({ message: 'Paket berhasil diimpor', kind: 'success' }));
      onSuccess();
    } catch (e) {
      const msg = String(e);
      try {
        const parsed = JSON.parse(msg) as string[];
        setErrors(parsed);
      } catch {
        setErrors([msg]);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <p style={{ fontSize: 14, color: 'var(--on-surface-variant)' }}>
        Import paket dari file ZIP. ZIP harus berisi <code>config.toml</code> di root,
        plus <code>materi/</code> dan <code>soal/</code> sesuai config.
      </p>
      <button className="btn btn-primary btn-block" onClick={pick} disabled={loading}>
        {loading ? 'Memuat...' : '📂 Pilih File ZIP'}
      </button>
      {errors.length > 0 && (
        <div className="error-box" style={{ marginTop: 12 }}>
          <strong>Validasi gagal:</strong>
          <ul style={{ margin: '6px 0 0 20px', padding: 0 }}>
            {errors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

function UrlTab({ onSuccess }: { onSuccess: () => void }) {
  const dispatch = useAppDispatch();
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const go = async () => {
    setErrors([]);
    if (!url.trim()) return;
    setLoading(true);
    try {
      await api.importFromUrl(url.trim());
      dispatch(pushToast({ message: 'Paket berhasil diimpor', kind: 'success' }));
      onSuccess();
    } catch (e) {
      const msg = String(e);
      try {
        const parsed = JSON.parse(msg) as string[];
        setErrors(parsed);
      } catch {
        setErrors([msg]);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <p style={{ fontSize: 14, color: 'var(--on-surface-variant)' }}>
        Tempel URL langsung ke file ZIP (misal <code>raw.githubusercontent.com/user/repo/main/packages/mandarin.zip</code>).
      </p>
      <input
        type="text"
        className="text-input"
        placeholder="https://..."
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        style={{ marginBottom: 8 }}
      />
      <button className="btn btn-primary btn-block" onClick={go} disabled={loading || !url.trim()}>
        {loading ? 'Mengunduh...' : '⬇️ Unduh & Impor'}
      </button>
      {errors.length > 0 && (
        <div className="error-box" style={{ marginTop: 12 }}>
          <strong>Validasi gagal:</strong>
          <ul style={{ margin: '6px 0 0 20px', padding: 0 }}>
            {errors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

function IndexTab({ onSuccess }: { onSuccess: () => void }) {
  const dispatch = useAppDispatch();
  const [repoUrl, setRepoUrl] = useState('');
  const [commit, setCommit] = useState('');
  const [pkgId, setPkgId] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const go = async () => {
    setErrors([]);
    if (!repoUrl.trim() || !commit.trim() || !pkgId.trim()) return;
    setLoading(true);
    try {
      await api.importFromIndex(repoUrl.trim(), commit.trim(), pkgId.trim());
      dispatch(pushToast({ message: 'Paket berhasil diimpor', kind: 'success' }));
      onSuccess();
    } catch (e) {
      const msg = String(e);
      try {
        const parsed = JSON.parse(msg) as string[];
        setErrors(parsed);
      } catch {
        setErrors([msg]);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <p style={{ fontSize: 14, color: 'var(--on-surface-variant)' }}>
        Ambil dari repository index komunitas. Index berisi <code>index.json</code> di root
        yang mendaftar paket + commit hash.
      </p>
      <input
        type="text"
        className="text-input"
        placeholder="https://github.com/user/asatest-index"
        value={repoUrl}
        onChange={(e) => setRepoUrl(e.target.value)}
        style={{ marginBottom: 8 }}
      />
      <input
        type="text"
        className="text-input"
        placeholder="Commit hash (7-40 karakter)"
        value={commit}
        onChange={(e) => setCommit(e.target.value)}
        style={{ marginBottom: 8 }}
      />
      <input
        type="text"
        className="text-input"
        placeholder="Package ID (misal: mandarin-hsk1)"
        value={pkgId}
        onChange={(e) => setPkgId(e.target.value)}
        style={{ marginBottom: 8 }}
      />
      <button className="btn btn-primary btn-block" onClick={go} disabled={loading || !repoUrl.trim() || !commit.trim() || !pkgId.trim()}>
        {loading ? 'Memuat...' : '🗂 Ambil dari Index'}
      </button>
      {errors.length > 0 && (
        <div className="error-box" style={{ marginTop: 12 }}>
          <strong>Validasi gagal:</strong>
          <ul style={{ margin: '6px 0 0 20px', padding: 0 }}>
            {errors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

function PasteTab({ onSuccess: _onSuccess }: { onSuccess: () => void }) {
  const dispatch = useAppDispatch();
  const [jsonl, setJsonl] = useState('');
  const [preview, setPreview] = useState<ValidateResult | null>(null);
  const [loading, setLoading] = useState(false);

  const validate = async () => {
    setLoading(true);
    setPreview(null);
    try {
      const res = await api.validateJsonl(jsonl);
      setPreview(res);
    } catch (e) {
      setPreview({ ok: false, count: 0, errors: [String(e)] });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <p style={{ fontSize: 14, color: 'var(--on-surface-variant)' }}>
        Paste JSONL dari AI. Validasi dulu sebelum simpan.
      </p>
      <details style={{ marginBottom: 12 }}>
        <summary style={{ cursor: 'pointer', fontSize: 13, color: 'var(--primary)' }}>
          📋 Salin prompt AI
        </summary>
        <pre style={{ background: 'var(--surface-tray)', padding: 12, borderRadius: 8, fontSize: 12, overflowX: 'auto', whiteSpace: 'pre-wrap' }}>
          {AI_PROMPT}
        </pre>
        <button
          className="btn btn-outline"
          style={{ height: 36, fontSize: 13, marginTop: 6 }}
          onClick={() => {
            navigator.clipboard.writeText(AI_PROMPT);
            dispatch(pushToast({ message: 'Prompt disalin', kind: 'success' }));
          }}
        >
          Salin Prompt
        </button>
      </details>

      <textarea
        className="code-editor"
        style={{ minHeight: 200, fontFamily: 'monospace', fontSize: 13 }}
        placeholder='{"id":"q1","type":"multiple_choice",...}'
        value={jsonl}
        onChange={(e) => setJsonl(e.target.value)}
      />

      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <button className="btn btn-outline" style={{ flex: 1 }} onClick={validate} disabled={loading || !jsonl.trim()}>
          {loading ? '...' : '✅ Validasi'}
        </button>
      </div>

      {preview && (
        <div style={{ marginTop: 12 }}>
          {preview.ok ? (
            <>
              <div className="feedback correct" style={{ marginBottom: 8 }}>
                <div className="feedback-title">Validasi sukses: {preview.count} soal</div>
                {preview.questions && preview.questions.length > 0 && (
                  <ul style={{ margin: '6px 0 0 20px', padding: 0, fontSize: 13 }}>
                    {preview.questions.slice(0, 5).map((q) => (
                      <li key={q.id}>{q.id} ({q.type}): {q.pertanyaan.slice(0, 60)}</li>
                    ))}
                    {preview.questions.length > 5 && (
                      <li>... dan {preview.questions.length - 5} lainnya</li>
                    )}
                  </ul>
                )}
              </div>
              <p style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
                Untuk menyimpan paket ini, bungkus dengan <code>config.toml</code> dan import via ZIP
                (editor lengkap akan hadir di Fase 6).
              </p>
            </>
          ) : (
            <div className="error-box">
              <strong>Validasi gagal:</strong>
              <ul style={{ margin: '6px 0 0 20px', padding: 0 }}>
                {preview.errors.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
