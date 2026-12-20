import { useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { addFile, removeFile, setActiveFile, updateFile } from '../../store/slices/editorSlice';

function langFor(path: string) {
  if (path.endsWith('.jsonl') || path.endsWith('.json')) return [json()];
  if (path.endsWith('.md')) return [markdown()];
  return [];
}

export function EditorCode() {
  const dispatch = useAppDispatch();
  const { files, activeFile } = useAppSelector((s) => s.editor);
  const [newFilePath, setNewFilePath] = useState('');
  const [adding, setAdding] = useState(false);

  const fileList = Object.keys(files).sort((a, b) => {
    if (a === 'config.toml') return -1;
    if (b === 'config.toml') return 1;
    return a.localeCompare(b);
  });

  const current = activeFile ?? fileList[0] ?? 'config.toml';
  const currentContent = files[current] ?? '';

  const handleAdd = () => {
    const p = newFilePath.trim();
    if (!p) return;
    dispatch(addFile(p));
    setNewFilePath('');
    setAdding(false);
  };

  const dark =
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-theme') === 'dark';

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 160px)' }}>
      <div className="editor-file-list">
        <div style={{ fontWeight: 600, padding: '8px 12px', fontSize: 12, color: 'var(--on-surface-variant)' }}>
          FILES
        </div>
        {fileList.map((f) => (
          <div
            key={f}
            className={`editor-file-item ${activeFile === f ? 'active' : ''}`}
            onClick={() => dispatch(setActiveFile(f))}
          >
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>{f}</span>
            {f !== 'config.toml' && (
              <button
                className="editor-file-del"
                onClick={(e) => { e.stopPropagation(); if (confirm(`Hapus ${f}?`)) dispatch(removeFile(f)); }}
              >
                ×
              </button>
            )}
          </div>
        ))}
        {adding ? (
          <div style={{ padding: 8 }}>
            <input
              type="text"
              value={newFilePath}
              onChange={(e) => setNewFilePath(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') setAdding(false); }}
              placeholder="materi/bab3.md"
              autoFocus
              style={{ width: '100%', marginBottom: 4 }}
            />
            <div style={{ display: 'flex', gap: 4 }}>
              <button className="btn btn-primary" style={{ height: 28, fontSize: 11, flex: 1 }} onClick={handleAdd}>OK</button>
              <button className="btn btn-outline" style={{ height: 28, fontSize: 11, flex: 1 }} onClick={() => setAdding(false)}>×</button>
            </div>
          </div>
        ) : (
          <button
            className="btn btn-outline"
            style={{ margin: 8, height: 32, fontSize: 12 }}
            onClick={() => setAdding(true)}
          >
            + File
          </button>
        )}
      </div>

      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '8px 12px', background: 'var(--surface-tray)', fontSize: 12, color: 'var(--on-surface-variant)', fontFamily: 'monospace' }}>
          {current}
        </div>
        <div style={{ flex: 1, overflow: 'auto' }}>
          <CodeMirror
            value={currentContent}
            onChange={(value) => dispatch(updateFile({ path: current, content: value }))}
            extensions={langFor(current)}
            theme={dark ? 'dark' : 'light'}
            height="100%"
            basicSetup={{
              lineNumbers: true,
              highlightActiveLine: true,
              foldGutter: true,
            }}
          />
        </div>
      </div>
    </div>
  );
}
