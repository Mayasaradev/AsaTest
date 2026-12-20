import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api/tauri';
import {
  parseAuthor,
  parseCrypto,
  type PackageDetail,
  type StepDetail,
} from '../lib/types';
import { AppBar } from '../components/AppBar';
import { save as saveDialog } from '@tauri-apps/plugin-dialog';
import { writeFile } from '@tauri-apps/plugin-fs';
import type { ReactElement } from 'react';
import { useAppDispatch } from '../store/hooks';
import { pushToast } from '../store/slices/uiSlice';

interface TreeNode {
  name: string;
  children: TreeNode[];
  step?: StepDetail;
}

function buildTree(steps: StepDetail[]): TreeNode {
  const root: TreeNode = { name: 'root', children: [] };
  for (const s of steps) {
    const parts = (s.folder_path ?? '').split('/').filter(Boolean);
    let node = root;
    for (const p of parts) {
      let child = node.children.find((c) => c.name === p && !c.step);
      if (!child) {
        child = { name: p, children: [] };
        node.children.push(child);
      }
      node = child;
    }
    node.children.push({
      name: s.title ?? s.file_path.split('/').pop() ?? `Step ${s.step_order + 1}`,
      children: [],
      step: s,
    });
  }
  return root;
}

function flattenTree(node: TreeNode): StepDetail[] {
  const out: StepDetail[] = [];
  for (const c of node.children) {
    if (c.step) out.push(c.step);
    out.push(...flattenTree(c));
  }
  return out;
}

export function PackagePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const [detail, setDetail] = useState<PackageDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .getPackageDetail(id)
      .then(setDetail)
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, [id]);

  const tree = useMemo(
    () => (detail ? buildTree(detail.steps) : null),
    [detail],
  );
  const flatSteps = useMemo(
    () => (detail ? flattenTree(buildTree(detail.steps)) : []),
    [detail],
  );

  const handleExport = async () => {
    if (!detail) return;
    try {
      const bytes = await api.exportPackage(detail.package.id);
      const fileName = `${detail.package.id}.zip`;
      const target = await saveDialog({
        defaultPath: fileName,
        filters: [{ name: 'ZIP', extensions: ['zip'] }],
      });
      if (!target) return;
      await writeFile(target, new Uint8Array(bytes));
      dispatch(pushToast({ message: `Diekspor ke ${target}`, kind: 'success' }));
    } catch (e) {
      dispatch(pushToast({ message: `Export gagal: ${String(e)}`, kind: 'error' }));
    }
  };

  if (loading) return <div className="app-shell"><div className="content">{t('home.loading')}</div></div>;

  if (error || !detail) {
    return (
      <div className="app-shell">
        <AppBar title="?" onBack={() => navigate('/home')} />
        <div className="content"><div className="error-box">{error ?? 'Not found'}</div></div>
      </div>
    );
  }

  const pkg = detail.package;
  const author = parseAuthor(pkg.author_json);
  const crypto = parseCrypto(pkg.crypto_json);

  const gotoStep = (step: StepDetail) => {
    navigate(`/step/${step.id}?pkg=${pkg.id}`);
  };

  const renderTree = (node: TreeNode, depth = 0): ReactElement[] => {
    const out: ReactElement[] = [];
    for (const c of node.children) {
      if (c.step) {
        const s = c.step;
        const isMateri = s.jenis === 'materi';
        const isFlashcard =
          s.questions.length > 0 && s.questions.every((q) => q.type === 'flashcard');
        const icon = isMateri ? '📘' : isFlashcard ? '🃏' : '✏️';
        const label = isMateri
          ? t('step.materi')
          : isFlashcard
            ? t('step.flashcard')
            : t('step.soal');
        out.push(
          <div
            key={`step-${s.id}`}
            className="step-item"
            style={{ marginLeft: depth * 16 }}
            onClick={() => gotoStep(s)}
          >
            <div className="step-num">{icon}</div>
            <div style={{ flex: 1 }}>
              <div className="step-title">{c.name}</div>
              <div className="step-type">
                {label}
                {s.questions.length > 0 && ` · ${s.questions.length}`}
              </div>
            </div>
            <div style={{ color: 'var(--on-surface-variant)' }}>›</div>
          </div>,
        );
      } else {
        out.push(
          <div
            key={`folder-${c.name}-${depth}`}
            style={{
              marginLeft: depth * 16,
              padding: '8px 4px',
              fontWeight: 600,
              fontSize: 14,
              color: 'var(--on-surface-variant)',
            }}
          >
            📁 {c.name}
          </div>,
        );
        out.push(...renderTree(c, depth + 1));
      }
    }
    return out;
  };

  return (
    <div className="app-shell">
      <AppBar
        title={pkg.nama}
        onBack={() => navigate('/home')}
        actions={
          <>
            {!pkg.readonly && (
              <button
                className="icon-btn"
                onClick={() => navigate(`/editor/${pkg.id}`)}
                aria-label="Edit"
                title="Edit paket"
              >
                ✏️
              </button>
            )}
            <button className="icon-btn" onClick={handleExport} aria-label="Export" title="Export ZIP">
              ⬇️
            </button>
          </>
        }
      />

      <div className="content">
        <div className="card" style={{ marginBottom: 16 }}>
          {pkg.deskripsi && <p style={{ marginTop: 0 }}>{pkg.deskripsi}</p>}
          {author.nama && (
            <p style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
              {t('package.author')}: {author.nama}
            </p>
          )}
          <p style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 0 }}>
            v{pkg.versi} · {pkg.tipe}
          </p>
        </div>

        <div className="section-title">{t('package.flow')}</div>
        <div className="step-list">
          {tree && renderTree(tree)}
        </div>

        {flatSteps.length > 0 && (
          <button
            className="btn btn-primary btn-block"
            style={{ marginTop: 24 }}
            onClick={() => gotoStep(flatSteps[0])}
          >
            {t('package.start')}
          </button>
        )}

        {Object.entries(crypto).length > 0 && (
          <>
            <div className="section-title">{t('package.donate')}</div>
            <p style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
              {t('package.donate_desc')}
            </p>
            {Object.entries(crypto).map(([coin, addr]) => (
              <div key={coin} className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{coin}</div>
                <div style={{ fontFamily: 'monospace', fontSize: 12, wordBreak: 'break-all' }}>
                  {addr}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
