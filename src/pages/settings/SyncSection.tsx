import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import {
  fetchRemoteInfo,
  fetchSyncStatus,
  pullSync,
  pushSync,
  signInGoogle,
  signOutGoogle,
} from '../../store/slices/syncSlice';
import { fetchPackages } from '../../store/slices/packagesSlice';
import { fetchAttempts } from '../../store/slices/attemptsSlice';
import { pushToast } from '../../store/slices/uiSlice';

function fmtBytes(n: number | null | undefined): string {
  if (!n) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function fmtDate(s: string | null): string {
  if (!s) return '—';
  try { return new Date(s).toLocaleString(); } catch { return s; }
}

export function SyncSection() {
  const dispatch = useAppDispatch();
  const sync = useAppSelector((s) => s.sync);
  const [showPullConfirm, setShowPullConfirm] = useState(false);

  useEffect(() => {
    dispatch(fetchSyncStatus());
  }, [dispatch]);

  useEffect(() => {
    if (sync.status?.signed_in) {
      dispatch(fetchRemoteInfo());
    }
  }, [sync.status?.signed_in, dispatch]);

  const handleSignIn = async () => {
    try {
      await dispatch(signInGoogle()).unwrap();
      dispatch(pushToast({ message: 'Login berhasil', kind: 'success' }));
      dispatch(fetchSyncStatus());
      dispatch(fetchRemoteInfo());
    } catch (e) {
      dispatch(pushToast({ message: `Login gagal: ${String(e)}`, kind: 'error' }));
    }
  };

  const handleSignOut = async () => {
    if (!confirm('Keluar dari Google Drive sync? Data lokal tidak dihapus.')) return;
    await dispatch(signOutGoogle());
    dispatch(pushToast({ message: 'Logout', kind: 'success' }));
  };

  const handlePush = async () => {
    try {
      const res = await dispatch(pushSync()).unwrap();
      dispatch(pushToast({
        message: `Push ${res.action}: ${fmtBytes(res.bytes_uploaded)}`,
        kind: 'success',
      }));
      dispatch(fetchSyncStatus());
      dispatch(fetchRemoteInfo());
    } catch (e) {
      dispatch(pushToast({ message: `Push gagal: ${String(e)}`, kind: 'error' }));
    }
  };

  const handlePull = async () => {
    setShowPullConfirm(false);
    try {
      const res = await dispatch(pullSync()).unwrap();
      dispatch(pushToast({
        message: `Pull: ${fmtBytes(res.bytes_downloaded)}`,
        kind: 'success',
      }));
      dispatch(fetchSyncStatus());
      dispatch(fetchRemoteInfo());
      dispatch(fetchPackages());
      dispatch(fetchAttempts());
    } catch (e) {
      dispatch(pushToast({ message: `Pull gagal: ${String(e)}`, kind: 'error' }));
    }
  };

  if (sync.loading && !sync.status) {
    return <div className="section-title">Sync (Google Drive)</div>;
  }

  const st = sync.status;

  if (!st?.configured) {
    return (
      <div>
        <div className="section-title">Sync (Google Drive)</div>
        <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
          <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
            Fitur sync belum dikonfigurasi di build ini.
          </div>
          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', lineHeight: 1.5 }}>
            Untuk mengaktifkan, register OAuth client (tipe "Desktop app") di
            Google Cloud Console, lalu set environment variables:
            <div style={{ marginTop: 6, fontFamily: 'monospace', fontSize: 11, background: 'var(--surface-tray)', padding: 6, borderRadius: 6 }}>
              GOOGLE_CLIENT_ID=...<br />
              GOOGLE_CLIENT_SECRET=...
            </div>
            dan rebuild aplikasi.
          </div>
        </div>
      </div>
    );
  }

  if (!st.signed_in) {
    return (
      <div>
        <div className="section-title">Sync (Google Drive)</div>
        <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
          <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
            Sinkronkan paket, riwayat, dan pengaturan lewat Google Drive <strong>pribadi kamu</strong>
            (tidak ada server AsaTest).
          </div>
        </div>
        <button
          className="btn btn-primary btn-block"
          onClick={handleSignIn}
          disabled={sync.signingIn}
        >
          {sync.signingIn ? 'Menunggu login di browser…' : '🔐 Login dengan Google'}
        </button>
        {sync.error && <div className="error-box" style={{ marginTop: 8 }}>{sync.error}</div>}
      </div>
    );
  }

  return (
    <div>
      <div className="section-title">Sync (Google Drive)</div>

      <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 4 }}>
        <div style={{ fontSize: 13 }}><strong>{st.email}</strong></div>
        <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
          Login sejak: {fmtDate(st.signed_in_at)}
        </div>
        <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
          Sync terakhir: {fmtDate(st.last_sync)}
        </div>
      </div>

      <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 4 }}>
        <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>Remote backup:</div>
        {sync.remote?.exists ? (
          <>
            <div style={{ fontSize: 13 }}>✅ Ada di Drive</div>
            <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
              {fmtBytes(sync.remote.size)} · modified {fmtDate(sync.remote.modified_time)}
            </div>
          </>
        ) : (
          <div style={{ fontSize: 13 }}>Belum ada backup di Drive</div>
        )}
      </div>

      <button
        className="btn btn-primary btn-block"
        style={{ marginBottom: 8 }}
        onClick={handlePush}
        disabled={sync.pushing || sync.pulling}
      >
        {sync.pushing ? 'Mengunggah…' : '⬆️ Push ke Google Drive'}
      </button>

      {!showPullConfirm ? (
        <button
          className="btn btn-outline btn-block"
          style={{ marginBottom: 8 }}
          onClick={() => setShowPullConfirm(true)}
          disabled={sync.pushing || sync.pulling || !sync.remote?.exists}
        >
          {sync.pulling ? 'Mengunduh…' : '⬇️ Pull dari Google Drive'}
        </button>
      ) : (
        <div className="error-box" style={{ marginBottom: 8 }}>
          <div style={{ marginBottom: 8, fontSize: 13 }}>
            <strong>Pull akan menghapus data lokal saat ini</strong> dan mengganti dengan isi Drive.
            Lanjutkan?
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-outline" style={{ flex: 1, height: 36 }} onClick={() => setShowPullConfirm(false)}>
              Batal
            </button>
            <button
              className="btn btn-primary"
              style={{ flex: 1, height: 36, background: 'var(--error)' }}
              onClick={handlePull}
            >
              Ya, pull
            </button>
          </div>
        </div>
      )}

      <button
        className="btn btn-outline btn-block"
        style={{ color: 'var(--error)', borderColor: 'var(--error)' }}
        onClick={handleSignOut}
        disabled={sync.pushing || sync.pulling}
      >
        Logout
      </button>

      {sync.error && <div className="error-box" style={{ marginTop: 8 }}>{sync.error}</div>}

      <p style={{ fontSize: 11, color: 'var(--on-surface-variant)', marginTop: 12, lineHeight: 1.5 }}>
        Data disimpan di <code>appDataFolder</code> Google Drive — folder tersembunyi
        yang hanya bisa diakses aplikasi ini. Tidak ada server AsaTest yang terlibat.
      </p>
    </div>
  );
}
