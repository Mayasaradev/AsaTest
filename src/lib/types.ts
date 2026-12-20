export interface PackageRow {
  id: string;
  nama: string;
  deskripsi: string | null;
  versi: string;
  tipe: 'materi' | 'soal';
  bahasa: string | null;
  tags_json: string | null;
  author_json: string | null;
  crypto_json: string | null;
  import_source: string;
  readonly: boolean;
  created_at: string;
  updated_at: string;
  dir_path: string;
}

export interface ContentBlock {
  kind: 'text' | 'code' | 'image' | 'audio';
  value?: string;
  language?: string;
  src?: string;
  max_play?: number;
}

export type QuestionType =
  | 'multiple_choice'
  | 'multiple_choice_complex'
  | 'true_false'
  | 'short_answer'
  | 'complex_fill'
  | 'matching'
  | 'ordering'
  | 'reading'
  | 'flashcard'
  | 'hotspot'
  | 'unknown';

export interface Question {
  id: string;
  type: QuestionType;
  bobot: number;
  difficulty?: number;
  tags: string[];
  content: ContentBlock[];
  interaction: Record<string, unknown>;
  answer: Record<string, unknown>;
  explanation?: ContentBlock[];
  media?: { audio?: string; image?: string };
  hint?: string;
}

export interface StepDetail {
  id: number;
  step_order: number;
  jenis: 'materi' | 'soal';
  title: string | null;
  file_path: string;
  folder_path: string | null;
  questions: Question[];
}

export interface PackageDetail {
  package: PackageRow;
  steps: StepDetail[];
}

export interface AnswerRecord {
  question_id: string;
  user_answer: UserAnswer;
  is_correct: boolean;
  bobot: number;
  time_ms?: number;
}

export interface Attempt {
  id: number | null;
  package_id: string;
  step_id: number;
  package_title: string;
  step_title: string | null;
  started_at: string;
  finished_at: string | null;
  score: number;
  total: number;
  percentage: number;
  answers: AnswerRecord[];
}

export interface AttemptSummary {
  id: number;
  package_id: string;
  step_id: number;
  package_title: string;
  step_title: string | null;
  started_at: string;
  finished_at: string | null;
  score: number;
  total: number;
  percentage: number;
}

export type UserAnswer =
  | { kind: 'picked'; picked: string[] }
  | { kind: 'text'; text: string }
  | { kind: 'blanks'; blanks: Record<string, string> }
  | { kind: 'pairs'; pairs: Record<string, string> }
  | { kind: 'order'; order: string[] }
  | { kind: 'subs'; subs: Record<string, UserAnswer> }
  | { kind: 'unanswered' };

export interface Author {
  nama?: string;
  email?: string;
  url?: string;
  github?: string;
}
export type CryptoWallet = Record<string, string>;

export function parseAuthor(json: string | null): Author {
  if (!json) return {};
  try { return JSON.parse(json) as Author; } catch { return {}; }
}
export function parseCrypto(json: string | null): CryptoWallet {
  if (!json) return {};
  try { return JSON.parse(json) as CryptoWallet; } catch { return {}; }
}
export function parseTags(json: string | null): string[] {
  if (!json) return [];
  try { return JSON.parse(json) as string[]; } catch { return []; }
}

export interface ValidationPreviewQuestion {
  id: string;
  type: string;
  pertanyaan: string;
}

export interface ValidateResult {
  ok: boolean;
  count: number;
  errors: string[];
  questions?: ValidationPreviewQuestion[];
}

// ============ Editor types ============

export interface EditorMeta {
  id: string;
  nama: string;
  deskripsi: string;
  versi: string;
  tipe: 'materi' | 'soal';
  bahasa: string;
  tags: string[];
  author: { nama: string; email: string; url: string; github: string };
  crypto: Record<string, string>;
}

export interface EditorStep {
  path: string;
  title: string;
  jenis: 'materi' | 'soal';
}

export interface EditorValidationPreview {
  ok: boolean;
  id: string | null;
  nama: string | null;
  step_count: number;
  question_count: number;
  errors: string[];
}

export function emptyEditorMeta(): EditorMeta {
  return {
    id: 'my-package',
    nama: 'My Package',
    deskripsi: '',
    versi: '1.0.0',
    tipe: 'materi',
    bahasa: 'id',
    tags: [],
    author: { nama: '', email: '', url: '', github: '' },
    crypto: {},
  };
}

export function generateToml(meta: EditorMeta, steps: EditorStep[]): string {
  const q = (s: string) => JSON.stringify(s);
  const lines: string[] = [];
  lines.push('[package]');
  lines.push(`id = ${q(meta.id)}`);
  lines.push(`nama = ${q(meta.nama)}`);
  if (meta.deskripsi) lines.push(`deskripsi = ${q(meta.deskripsi)}`);
  lines.push(`versi = ${q(meta.versi)}`);
  lines.push(`tipe = ${q(meta.tipe)}`);
  if (meta.bahasa) lines.push(`bahasa = ${q(meta.bahasa)}`);
  if (meta.tags.length) lines.push(`tags = [${meta.tags.map(q).join(', ')}]`);
  const authFields: [string, string][] = [];
  if (meta.author.nama) authFields.push(['nama', meta.author.nama]);
  if (meta.author.email) authFields.push(['email', meta.author.email]);
  if (meta.author.url) authFields.push(['url', meta.author.url]);
  if (meta.author.github) authFields.push(['github', meta.author.github]);
  if (authFields.length) {
    lines.push('');
    lines.push('[author]');
    for (const [k, v] of authFields) lines.push(`${k} = ${q(v)}`);
  }
  const cryptoEntries = Object.entries(meta.crypto).filter(([, v]) => v);
  if (cryptoEntries.length) {
    lines.push('');
    lines.push('[crypto]');
    for (const [k, v] of cryptoEntries) lines.push(`${k} = ${q(v)}`);
  }
  for (const s of steps) {
    lines.push('');
    lines.push('[[alur]]');
    lines.push(`jenis = ${q(s.jenis)}`);
    lines.push(`path = ${q(s.path)}`);
    if (s.title) lines.push(`title = ${q(s.title)}`);
  }
  return lines.join('\n') + '\n';
}

export function parseJsonl(content: string): Question[] {
  const out: Question[] = [];
  for (const line of content.split('\n')) {
    const t = line.trim();
    if (!t) continue;
    try { out.push(JSON.parse(t) as Question); } catch { /* skip */ }
  }
  return out;
}

export function serializeJsonl(questions: Question[]): string {
  return questions.map((q) => JSON.stringify(q)).join('\n') + '\n';
}
