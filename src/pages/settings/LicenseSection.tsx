import { useEffect, useState } from 'react';
import { backupApi, type LicenseEntry } from '../../lib/api/tauri';

export function LicenseSection() {
  const [entries, setEntries] = useState<LicenseEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'npm' | 'rust'>('all');

  useEffect(() => {
    backupApi.licenses()
      .then(setEntries)
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = entries.filter((e) => filter === 'all' || e.type === filter);

  return (
    <div>
      <div className="section-title">Lisensi</div>

      <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
        <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
          Aplikasi ini dilisensikan di bawah <strong>AGPL-3.0-or-later</strong>.
        </div>
        <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
          Standar file soal: JSONL v3.0 · Standar paket: TOML v1.0
        </div>
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
        <button className={`chip ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>
          Semua ({entries.length})
        </button>
        <button className={`chip ${filter === 'npm' ? 'active' : ''}`} onClick={() => setFilter('npm')}>
          NPM
        </button>
        <button className={`chip ${filter === 'rust' ? 'active' : ''}`} onClick={() => setFilter('rust')}>
          Rust
        </button>
      </div>

      {loading && <p style={{ fontSize: 13 }}>Memuat lisensi…</p>}

      {!loading && filtered.length === 0 && (
        <p style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
          Belum ada lisensi ter-generate. Jalankan <code>npm run gen-licenses</code>.
        </p>
      )}

      <div style={{ maxHeight: 400, overflowY: 'auto' }}>
        {filtered.map((e, i) => (
          <div key={`${e.type}-${e.name}-${e.version}-${i}`} className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', padding: 10, minHeight: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <strong>{e.name}</strong>
              <span style={{ color: 'var(--on-surface-variant)', fontSize: 12 }}>{e.version}</span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--on-surface-variant)', marginTop: 2 }}>
              {e.type} · {e.license}
              {e.url && (
                <>
                  {' · '}
                  <a href={e.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)' }}>
                    situs
                  </a>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
