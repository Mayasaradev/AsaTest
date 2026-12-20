import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { save as saveDialog, open as openDialog } from '@tauri-apps/plugin-dialog';
import { readFile, writeFile } from '@tauri-apps/plugin-fs';
import { backupApi, type StorageInfo } from '../../lib/api/tauri';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import { fetchPackages } from '../../store/slices/packagesSlice';
import { fetchAttempts } from '../../store/slices/attemptsSlice';

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export function DataSection() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [info, setInfo] = useState<StorageInfo | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const refresh = () => {
    backupApi.storageInfo().then(setInfo).catch(() => {});
  };

  useEffect(() => { refresh(); }, []);

  const handleBackup = async () => {
    setBusy('backup');
    try {
      const bytes = await backupApi.backup();
      const target = await saveDialog({
        defaultPath: `asatest-backup-${Date.now()}.zip`,
        filters: [{ name: 'ZIP', extensions: ['zip'] }],
      });
      if (target) {
        await writeFile(target, new Uint8Array(bytes));
        dispatch(pushToast({ message: 'Backup tersimpan', kind: 'success' }));
      }
    } catch (e) {
      dispatch(pushToast({ message: `Backup gagal: ${String(e)}`, kind: 'error' }));
    } finally {
      setBusy(null);
    }
  };

  const handleRestore = async () => {
    setBusy('restore');
    try {
      const path = await openDialog({ filters: [{ name: 'ZIP', extensions: ['zip'] }], multiple: false });
      if (!path) return;
      const bytes = await readFile(path as string);
      await backupApi.restore(new Uint8Array(bytes));
      dispatch(pushToast({ message: 'Restore sukses', kind: 'success' }));
      dispatch(fetchPackages());
      dispatch(fetchAttempts());
      navigate('/home');
    } catch (e) {
      dispatch(pushToast({ message: `Restore gagal: ${String(e)}`, kind: 'error' }));
    } finally {
      setBusy(null);
    }
  };

  const handleReset = async () => {
    setBusy('reset');
    try {
      await backupApi.reset();
      dispatch(pushToast({ message: 'Aplikasi direset', kind: 'success' }));
      setConfirmReset(false);
      dispatch(fetchPackages());
      dispatch(fetchAttempts());
      navigate('/home');
    } catch (e) {
      dispatch(pushToast({ message: `Reset gagal: ${String(e)}`, kind: 'error' }));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <div className="section-title">Data &amp; Penyimpanan</div>

      {info && (
        <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
          <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
            <div>Database: {formatBytes(info.db_size)}</div>
            <div>Paket: {formatBytes(info.packages_size)}</div>
            <div>Jumlah paket: {info.package_count}</div>
            <div>Jumlah riwayat: {info.attempt_count}</div>
          </div>
        </div>
      )}

      <button
        className="btn btn-outline btn-block"
        style={{ marginBottom: 8 }}
        onClick={handleBackup}
        disabled={busy !== null}
      >
        {busy === 'backup' ? 'Menyiapkan backup…' : '💾 Backup semua data (ZIP)'}
      </button>

      <button
        className="btn btn-outline btn-block"
        style={{ marginBottom: 8 }}
        onClick={handleRestore}
        disabled={busy !== null}
      >
        {busy === 'restore' ? 'Restoring…' : '♻️ Restore dari backup'}
      </button>

      {!confirmReset ? (
        <button
          className="btn btn-outline btn-block"
          style={{ color: 'var(--error)', borderColor: 'var(--error)' }}
          onClick={() => setConfirmReset(true)}
          disabled={busy !== null}
        >
          🗑 Reset aplikasi (hapus semua data)
        </button>
      ) : (
        <div className="error-box">
          <div style={{ marginBottom: 8 }}>
            <strong>Yakin?</strong> Semua data (paket, riwayat, pengaturan) akan dihapus.
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-outline" style={{ flex: 1, height: 36 }} onClick={() => setConfirmReset(false)}>
              Batal
            </button>
            <button
              className="btn btn-primary"
              style={{ flex: 1, height: 36, background: 'var(--error)' }}
              onClick={handleReset}
              disabled={busy !== null}
            >
              Ya, reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
