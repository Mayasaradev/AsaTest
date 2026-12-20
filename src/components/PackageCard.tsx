import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { PackageRow } from '../lib/types';
import { parseTags } from '../lib/types';

const PALETTE = [
  { bg: '#E3F2FD', border: '#90CAF9', text: '#0D47A1', accent: '#1976D2' },
  { bg: '#E8F5E9', border: '#A5D6A7', text: '#1B5E20', accent: '#388E3C' },
  { bg: '#FFF3E0', border: '#FFCC80', text: '#E65100', accent: '#F57C00' },
  { bg: '#F3E5F5', border: '#CE93D8', text: '#4A148C', accent: '#7B1FA2' },
  { bg: '#FCE4EC', border: '#F48FB1', text: '#880E4F', accent: '#C2185B' },
  { bg: '#E0F7FA', border: '#80DEEA', text: '#006064', accent: '#0097A7' },
  { bg: '#FFF9C4', border: '#FFF59D', text: '#F57F17', accent: '#FBC02D' },
];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function PackageCard({ pkg }: { pkg: PackageRow }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const pal = PALETTE[hash(pkg.id) % PALETTE.length];
  const tags = parseTags(pkg.tags_json);

  return (
    <div
      className="card card-clickable"
      style={{ background: pal.bg, borderColor: pal.border }}
      onClick={() => navigate(`/package/${pkg.id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') navigate(`/package/${pkg.id}`);
      }}
    >
      <div className="card-title" style={{ color: pal.text }}>{pkg.nama}</div>
      {pkg.deskripsi && (
        <div style={{ fontSize: 13, color: pal.text, opacity: 0.85, marginTop: 4 }}>
          {pkg.deskripsi}
        </div>
      )}
      <div className="card-meta" style={{ color: pal.text, opacity: 0.75 }}>
        <span
          style={{
            background: pal.accent,
            color: '#fff',
            padding: '2px 10px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 500,
          }}
        >
          {t(`home.filter.${pkg.tipe}`)}
        </span>
        &nbsp; v{pkg.versi}
        {tags.length > 0 && (
          <>
            &nbsp;·&nbsp;
            {tags.slice(0, 3).join(', ')}
          </>
        )}
        {pkg.readonly && (
          <>
            &nbsp;·&nbsp;<em>read-only</em>
          </>
        )}
      </div>
    </div>
  );
}
