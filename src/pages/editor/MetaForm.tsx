import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { updateMeta } from '../../store/slices/editorSlice';
import type { EditorMeta } from '../../lib/types';

export function MetaForm() {
  const dispatch = useAppDispatch();
  const meta = useAppSelector((s) => s.editor.meta);
  const [tagInput, setTagInput] = useState('');

  const patch = (p: Partial<EditorMeta>) => dispatch(updateMeta(p));

  const addTag = () => {
    const t = tagInput.trim();
    if (t && !meta.tags.includes(t)) {
      patch({ tags: [...meta.tags, t] });
    }
    setTagInput('');
  };

  const removeTag = (t: string) => {
    patch({ tags: meta.tags.filter((x) => x !== t) });
  };

  return (
    <div>
      <div className="section-title">Metadata</div>

      <div className="editor-field">
        <label>ID (unik, lowercase, tanpa spasi)</label>
        <input
          type="text"
          value={meta.id}
          onChange={(e) => patch({ id: e.target.value.replace(/[^a-z0-9-]/g, '') })}
        />
      </div>

      <div className="editor-field">
        <label>Nama</label>
        <input type="text" value={meta.nama} onChange={(e) => patch({ nama: e.target.value })} />
      </div>

      <div className="editor-field">
        <label>Deskripsi</label>
        <textarea
          value={meta.deskripsi}
          onChange={(e) => patch({ deskripsi: e.target.value })}
          rows={2}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div className="editor-field">
          <label>Versi</label>
          <input type="text" value={meta.versi} onChange={(e) => patch({ versi: e.target.value })} />
        </div>
        <div className="editor-field">
          <label>Tipe</label>
          <select
            value={meta.tipe}
            onChange={(e) => patch({ tipe: e.target.value as 'materi' | 'soal' })}
          >
            <option value="materi">Materi</option>
            <option value="soal">Soal</option>
          </select>
        </div>
        <div className="editor-field">
          <label>Bahasa</label>
          <input type="text" value={meta.bahasa} onChange={(e) => patch({ bahasa: e.target.value })} />
        </div>
      </div>

      <div className="editor-field">
        <label>Tags</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 4 }}>
          {meta.tags.map((t) => (
            <span key={t} className="chip" style={{ cursor: 'pointer' }} onClick={() => removeTag(t)}>
              {t} ×
            </span>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <input
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
            placeholder="Tambah tag..."
            style={{ flex: 1 }}
          />
          <button className="btn btn-outline" style={{ height: 36, padding: '0 12px' }} onClick={addTag}>
            +
          </button>
        </div>
      </div>

      <div className="section-title">Author (opsional)</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div className="editor-field">
          <label>Nama</label>
          <input type="text" value={meta.author.nama} onChange={(e) => patch({ author: { ...meta.author, nama: e.target.value } })} />
        </div>
        <div className="editor-field">
          <label>GitHub</label>
          <input type="text" value={meta.author.github} onChange={(e) => patch({ author: { ...meta.author, github: e.target.value } })} />
        </div>
      </div>

      <div className="section-title">Crypto Wallet (opsional)</div>
      {['BTC', 'ETH', 'USDT', 'SOL'].map((coin) => (
        <div key={coin} className="editor-field">
          <label>{coin}</label>
          <input
            type="text"
            value={meta.crypto[coin] ?? ''}
            onChange={(e) => patch({ crypto: { ...meta.crypto, [coin]: e.target.value } })}
            placeholder={coin + ' address'}
          />
        </div>
      ))}
    </div>
  );
}
