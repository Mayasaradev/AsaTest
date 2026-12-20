import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import {
  addQuestion,
  addStep,
  removeQuestion,
  removeStep,
  setExpandedStep,
  updateFile,
  updateQuestion,
  updateStep,
} from '../../store/slices/editorSlice';
import { parseJsonl, type Question } from '../../lib/types';
import { MetaForm } from './MetaForm';
import { QuestionModal } from './QuestionModal';

export function EditorGui() {
  const dispatch = useAppDispatch();
  const { meta, steps, files, expandedStepPath } = useAppSelector((s) => s.editor);
  const [modal, setModal] = useState<{ stepPath: string; idx: number; initial: Question | null } | null>(null);

  const addMateriStep = () => {
    const n = steps.filter((s) => s.jenis === 'materi').length + 1;
    const slug = `bab${n}`;
    dispatch(addStep({ path: `materi/${slug}.md`, title: `Materi ${n}`, jenis: 'materi' }));
  };

  const addSoalStep = () => {
    const n = steps.filter((s) => s.jenis === 'soal').length + 1;
    const slug = `bab${n}`;
    dispatch(addStep({ path: `soal/${slug}.jsonl`, title: `Soal ${n}`, jenis: 'soal' }));
  };

  return (
    <div className="content">
      <MetaForm />

      <div className="section-title" style={{ marginTop: 24 }}>Struktur</div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button className="btn btn-outline" style={{ flex: 1, height: 40, fontSize: 13 }} onClick={addMateriStep}>
          + Materi
        </button>
        <button className="btn btn-outline" style={{ flex: 1, height: 40, fontSize: 13 }} onClick={addSoalStep}>
          + Soal
        </button>
      </div>

      {steps.length === 0 && (
        <div className="empty-state" style={{ padding: 24 }}>
          Belum ada tahap. Tekan tombol di atas untuk menambah.
        </div>
      )}

      {steps.map((step, idx) => {
        const expanded = expandedStepPath === step.path;
        const content = files[step.path] ?? '';
        const questions = step.jenis === 'soal' ? parseJsonl(content) : [];

        return (
          <div key={step.path} className="editor-step" style={{ marginBottom: 8 }}>
            <div
              className="editor-step-header"
              onClick={() => dispatch(setExpandedStep(expanded ? null : step.path))}
              style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: 12,
                background: 'var(--surface-card)', border: '1px solid var(--hairline)',
                borderRadius: 12, cursor: 'pointer',
              }}
            >
              <span>{step.jenis === 'materi' ? '📘' : '✏️'}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{step.title || '(tanpa judul)'}</div>
                <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>{step.path}</div>
              </div>
              <button
                className="icon-btn"
                onClick={(e) => { e.stopPropagation(); if (confirm(`Hapus tahap "${step.title}"?`)) dispatch(removeStep(step.path)); }}
              >
                🗑
              </button>
              <span style={{ fontSize: 20, color: 'var(--on-surface-variant)' }}>{expanded ? '▾' : '▸'}</span>
            </div>

            {expanded && (
              <div style={{ padding: 12, background: 'var(--surface)', border: '1px solid var(--hairline)', borderTop: 'none', borderBottomLeftRadius: 12, borderBottomRightRadius: 12 }}>
                <div className="editor-field">
                  <label>Judul tahap</label>
                  <input
                    type="text"
                    value={step.title}
                    onChange={(e) => dispatch(updateStep({ path: step.path, patch: { title: e.target.value } }))}
                  />
                </div>

                {step.jenis === 'materi' && (
                  <>
                    <div className="editor-field">
                      <label>Konten Markdown</label>
                      <textarea
                        value={content}
                        onChange={(e) => dispatch(updateFile({ path: step.path, content: e.target.value }))}
                        rows={10}
                        style={{ fontFamily: 'monospace', fontSize: 13 }}
                      />
                    </div>
                  </>
                )}

                {step.jenis === 'soal' && (
                  <>
                    <div className="editor-field">
                      <label>Soal ({questions.length})</label>
                      {questions.map((q, qi) => (
                        <div key={qi} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 8, border: '1px solid var(--hairline)', borderRadius: 8, marginBottom: 4 }}>
                          <span className="chip" style={{ fontSize: 11 }}>{q.type}</span>
                          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13 }}>
                            {q.content.map((b) => (b.kind === 'text' ? b.value : '')).join(' ') || '(kosong)'}
                          </span>
                          <button className="icon-btn" onClick={() => setModal({ stepPath: step.path, idx: qi, initial: q })}>✎</button>
                          <button className="icon-btn" onClick={() => dispatch(removeQuestion({ stepPath: step.path, idx: qi }))}>🗑</button>
                        </div>
                      ))}
                      <button
                        className="btn btn-outline"
                        style={{ height: 36, fontSize: 13, marginTop: 4 }}
                        onClick={() => setModal({ stepPath: step.path, idx: -1, initial: null })}
                      >
                        + Tambah Soal
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}

      {modal && (
        <QuestionModal
          initial={modal.initial}
          onCancel={() => setModal(null)}
          onSave={(q) => {
            if (modal.idx < 0) {
              dispatch(addQuestion({ stepPath: modal.stepPath, question: q }));
            } else {
              dispatch(updateQuestion({ stepPath: modal.stepPath, idx: modal.idx, question: q }));
            }
            setModal(null);
          }}
        />
      )}
    </div>
  );
}
