import { useState } from 'react';
import type { ContentBlock, Question, QuestionType } from '../../lib/types';

interface Props {
  initial: Question | null;
  onSave: (q: Question) => void;
  onCancel: () => void;
}

const TYPES: { value: QuestionType; label: string }[] = [
  { value: 'multiple_choice', label: 'Multiple Choice' },
  { value: 'multiple_choice_complex', label: 'Multiple Choice Complex' },
  { value: 'true_false', label: 'True / False' },
  { value: 'short_answer', label: 'Short Answer' },
  { value: 'flashcard', label: 'Flashcard' },
];

function contentText(blocks: ContentBlock[] | undefined): string {
  if (!blocks) return '';
  return blocks.map((b) => (b.kind === 'text' ? b.value ?? '' : '')).join('\n');
}

function textBlock(s: string): ContentBlock[] {
  return s.trim() ? [{ kind: 'text', value: s }] : [];
}

function emptyQuestion(type: QuestionType): Question {
  const base: Question = {
    id: `q${Date.now()}`,
    type,
    bobot: 1.0,
    tags: [],
    content: [],
    interaction: {},
    answer: {},
  };
  if (type === 'multiple_choice' || type === 'multiple_choice_complex' || type === 'true_false') {
    base.interaction = {
      choices: [
        { id: 'A', content: [{ kind: 'text', value: '' }] },
        { id: 'B', content: [{ kind: 'text', value: '' }] },
      ],
    };
    base.answer = { correct_ids: [] };
  } else if (type === 'short_answer') {
    base.answer = { correct: [''] };
  } else if (type === 'flashcard') {
    base.interaction = { front: [], back: [] };
    base.answer = {};
  }
  return base;
}

export function QuestionModal({ initial, onSave, onCancel }: Props) {
  const [type, setType] = useState<QuestionType>(initial?.type ?? 'multiple_choice');
  const [draft, setDraft] = useState<Question>(initial ?? emptyQuestion('multiple_choice'));
  const [rawMode, setRawMode] = useState(false);
  const [rawJson, setRawJson] = useState(JSON.stringify(draft, null, 2));

  const patch = (p: Partial<Question>) => {
    const next = { ...draft, ...p };
    setDraft(next);
    if (!rawMode) setRawJson(JSON.stringify(next, null, 2));
  };

  const changeType = (t: QuestionType) => {
    setType(t);
    const next = emptyQuestion(t);
    next.id = draft.id;
    setDraft(next);
    setRawJson(JSON.stringify(next, null, 2));
  };

  const handleSave = () => {
    if (rawMode) {
      try {
        const parsed = JSON.parse(rawJson) as Question;
        onSave(parsed);
      } catch (e) {
        alert('JSON tidak valid: ' + String(e));
      }
    } else {
      onSave(draft);
    }
  };

  const questionsChoices = (draft.interaction.choices as { id: string; content: ContentBlock[] }[] | undefined) ?? [];
  const correctIds = (draft.answer.correct_ids as string[] | undefined) ?? [];

  const setChoiceText = (idx: number, val: string) => {
    const next = [...questionsChoices];
    next[idx] = { ...next[idx], content: [{ kind: 'text', value: val }] };
    patch({ interaction: { ...draft.interaction, choices: next } });
  };

  const addChoice = () => {
    const nextId = String.fromCharCode(65 + questionsChoices.length);
    patch({
      interaction: {
        ...draft.interaction,
        choices: [...questionsChoices, { id: nextId, content: [{ kind: 'text', value: '' }] }],
      },
    });
  };

  const removeChoice = (idx: number) => {
    const removed = questionsChoices[idx].id;
    patch({
      interaction: { ...draft.interaction, choices: questionsChoices.filter((_, i) => i !== idx) },
      answer: { correct_ids: correctIds.filter((c) => c !== removed) },
    });
  };

  const toggleCorrect = (id: string) => {
    if (type === 'multiple_choice_complex') {
      const next = correctIds.includes(id) ? correctIds.filter((x) => x !== id) : [...correctIds, id];
      patch({ answer: { correct_ids: next } });
    } else {
      patch({ answer: { correct_ids: [id] } });
    }
  };

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 20 }}>{initial ? 'Edit Soal' : 'Soal Baru'}</h2>
          <button className="icon-btn" onClick={onCancel}>×</button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <select value={type} onChange={(e) => changeType(e.target.value as QuestionType)} disabled={!!initial}>
            {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <button
            className="btn btn-outline"
            style={{ height: 36, fontSize: 13 }}
            onClick={() => setRawMode(!rawMode)}
          >
            {rawMode ? '🎨 Form' : '</> Raw JSON'}
          </button>
        </div>

        {rawMode ? (
          <textarea
            className="code-editor"
            style={{ minHeight: 300, fontFamily: 'monospace', fontSize: 13 }}
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
          />
        ) : (
          <>
            <div className="editor-field">
              <label>ID (unik)</label>
              <input type="text" value={draft.id} onChange={(e) => patch({ id: e.target.value })} />
            </div>

            <div className="editor-field">
              <label>Bobot</label>
              <input
                type="number"
                step="0.1"
                value={draft.bobot}
                onChange={(e) => patch({ bobot: Number(e.target.value) })}
              />
            </div>

            <div className="editor-field">
              <label>Pertanyaan (Markdown)</label>
              <textarea
                value={contentText(draft.content)}
                onChange={(e) => patch({ content: textBlock(e.target.value) })}
                rows={3}
              />
            </div>

            {(type === 'multiple_choice' || type === 'multiple_choice_complex' || type === 'true_false') && (
              <div className="editor-field">
                <label>Pilihan ({type === 'true_false' ? 'T=Benar, F=Salah' : 'Pilih jawaban benar'})</label>
                {questionsChoices.map((c, i) => (
                  <div key={i} style={{ display: 'flex', gap: 4, marginBottom: 4, alignItems: 'center' }}>
                    <input
                      type="checkbox"
                      checked={correctIds.includes(c.id)}
                      onChange={() => toggleCorrect(c.id)}
                      title="Jawaban benar"
                    />
                    <span style={{ fontWeight: 600, width: 24 }}>{c.id}</span>
                    <input
                      type="text"
                      value={contentText(c.content)}
                      onChange={(e) => setChoiceText(i, e.target.value)}
                      style={{ flex: 1 }}
                    />
                    {type !== 'true_false' && (
                      <button className="icon-btn" onClick={() => removeChoice(i)}>×</button>
                    )}
                  </div>
                ))}
                {type !== 'true_false' && (
                  <button className="btn btn-outline" style={{ height: 32, fontSize: 12 }} onClick={addChoice}>
                    + Pilihan
                  </button>
                )}
              </div>
            )}

            {type === 'short_answer' && (
              <div className="editor-field">
                <label>Jawaban benar (satu per baris, case-insensitive)</label>
                <textarea
                  value={((draft.answer.correct as string[] | undefined) ?? []).join('\n')}
                  onChange={(e) => patch({ answer: { correct: e.target.value.split('\n').filter(Boolean) } })}
                  rows={3}
                />
              </div>
            )}

            {type === 'flashcard' && (
              <>
                <div className="editor-field">
                  <label>Depan</label>
                  <textarea
                    value={contentText(draft.interaction.front as ContentBlock[] | undefined)}
                    onChange={(e) => patch({ interaction: { ...draft.interaction, front: textBlock(e.target.value) } })}
                    rows={2}
                  />
                </div>
                <div className="editor-field">
                  <label>Belakang</label>
                  <textarea
                    value={contentText(draft.interaction.back as ContentBlock[] | undefined)}
                    onChange={(e) => patch({ interaction: { ...draft.interaction, back: textBlock(e.target.value) } })}
                    rows={2}
                  />
                </div>
              </>
            )}

            <div className="editor-field">
              <label>Pembahasan (opsional, Markdown)</label>
              <textarea
                value={contentText(draft.explanation)}
                onChange={(e) => patch({ explanation: textBlock(e.target.value) })}
                rows={2}
              />
            </div>

            <div className="editor-field">
              <label>Hint (opsional)</label>
              <input
                type="text"
                value={draft.hint ?? ''}
                onChange={(e) => patch({ hint: e.target.value || undefined })}
              />
            </div>
          </>
        )}

        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button className="btn btn-outline" style={{ flex: 1 }} onClick={onCancel}>Batal</button>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleSave}>Simpan</button>
        </div>
      </div>
    </div>
  );
}
