import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { clearLogs, pushToast } from '../../store/slices/uiSlice';

export function LogSection() {
  const dispatch = useAppDispatch();
  const logs = useAppSelector((s) => s.ui.logs);
  const [open, setOpen] = useState(false);

  const exportLogs = () => {
    const text = logs
      .map((l) => `[${new Date(l.ts).toISOString()}] [${l.level.toUpperCase()}] ${l.message}`)
      .join('\n');
    navigator.clipboard.writeText(text)
      .then(() => dispatch(pushToast({ message: 'Log disalin ke clipboard', kind: 'success' })))
      .catch(() => dispatch(pushToast({ message: 'Gagal menyalin', kind: 'error' })));
  };

  return (
    <div>
      <div className="section-title">Log Aplikasi</div>

      <div className="settings-row clickable" onClick={() => setOpen((v) => !v)}>
        <span>Lihat log ({logs.length} entri)</span>
        <span>{open ? '▾' : '▸'}</span>
      </div>

      {open && (
        <>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <button className="btn btn-outline" style={{ flex: 1, height: 36, fontSize: 13 }} onClick={exportLogs}>
              Salin semua
            </button>
            <button
              className="btn btn-outline"
              style={{ flex: 1, height: 36, fontSize: 13, color: 'var(--error)', borderColor: 'var(--error)' }}
              onClick={() => dispatch(clearLogs())}
            >
              Hapus semua
            </button>
          </div>

          <div
            style={{
              maxHeight: 300,
              overflowY: 'auto',
              background: 'var(--surface-tray)',
              borderRadius: 8,
              padding: 8,
              fontFamily: 'monospace',
              fontSize: 11,
              lineHeight: 1.5,
            }}
          >
            {logs.length === 0 && (
              <div style={{ color: 'var(--on-surface-variant)' }}>Belum ada log.</div>
            )}
            {logs.slice().reverse().map((l) => (
              <div
                key={l.id}
                style={{
                  color: l.level === 'error' ? 'var(--error)' : l.level === 'warn' ? '#ea580c' : 'var(--on-surface)',
                }}
              >
                [{new Date(l.ts).toLocaleTimeString()}] {l.message}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
