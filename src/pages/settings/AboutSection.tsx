export function AboutSection() {
  return (
    <div>
      <div className="section-title">Tentang</div>
      <div className="settings-row">
        <span>Versi</span>
        <span style={{ fontSize: 14, color: 'var(--on-surface-variant)' }}>0.7.0</span>
      </div>
      <div className="settings-row">
        <span>Lisensi Aplikasi</span>
        <span style={{ fontSize: 14, color: 'var(--on-surface-variant)' }}>AGPL-3.0-or-later</span>
      </div>
      <div className="settings-row clickable">
        <span>Repositori GitHub</span>
        <a href="https://github.com/asatest/asatest" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)', fontSize: 14, textDecoration: 'none' }}>
          ↗
        </a>
      </div>
      <div className="settings-row">
        <span>Standar File Soal</span>
        <span style={{ fontSize: 14, color: 'var(--on-surface-variant)' }}>JSONL v3.0</span>
      </div>
      <p style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 16, lineHeight: 1.5 }}>
        AsaTest — aplikasi latihan soal offline, open-source, tanpa backend.
        Dibuat dengan Tauri 2 + React + Rust.
      </p>
    </div>
  );
}
