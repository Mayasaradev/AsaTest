import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { api } from '../../lib/api/tauri';
import type {
  Attempt,
  PackageDetail,
  Question,
  StepDetail,
  UserAnswer,
} from '../../lib/types';

export type ExerciseStatus = 'idle' | 'loading' | 'ready' | 'finished' | 'error';
export type StepMode = 'exercise' | 'flashcard' | 'materi';

export interface ExerciseState {
  packageId: string | null;
  packageTitle: string | null;
  packageDir: string | null;
  step: StepDetail | null;
  mode: StepMode | null;
  questions: Question[];
  currentIdx: number;
  answers: Record<string, UserAnswer>;
  correctness: Record<string, boolean>;
  submitted: Record<string, boolean>;
  startedAt: string | null;
  finishedAt: string | null;
  status: ExerciseStatus;
  error: string | null;
  // flashcard unlimited
  flashcardIdx: number;
  flashcardFlipped: boolean;
  flashcardOrder: number[]; // indices
  // shuffle support (from settings)
  shuffledOrder: number[] | null;
  shuffleChoices: boolean;
  attemptId: number | null;
}

const initialState: ExerciseState = {
  packageId: null,
  packageTitle: null,
  packageDir: null,
  step: null,
  mode: null,
  questions: [],
  currentIdx: 0,
  answers: {},
  correctness: {},
  submitted: {},
  startedAt: null,
  finishedAt: null,
  status: 'idle',
  error: null,
  flashcardIdx: 0,
  flashcardFlipped: false,
  flashcardOrder: [],
  shuffledOrder: null,
  shuffleChoices: false,
  attemptId: null,
};

/** Load package detail (once per step entry) and initialize exercise state. */
export const startStep = createAsyncThunk(
  'exercise/startStep',
  async (
    {
      packageId,
      stepId,
      shuffleQuestions,
      shuffleChoices,
    }: {
      packageId: string;
      stepId: number;
      shuffleQuestions: boolean;
      shuffleChoices: boolean;
    },
    { rejectWithValue },
  ) => {
    try {
      const detail: PackageDetail = await api.getPackageDetail(packageId);
      const step = detail.steps.find((s) => s.id === stepId);
      if (!step) return rejectWithValue(`Step ${stepId} tidak ditemukan`);

      let mode: StepMode = 'exercise';
      if (step.jenis === 'materi') mode = 'materi';
      else if (
        step.questions.length > 0 &&
        step.questions.every((q) => q.type === 'flashcard')
      ) {
        mode = 'flashcard';
      }

      const n = step.questions.length;
      const order = Array.from({ length: n }, (_, i) => i);
      if (shuffleQuestions && mode === 'exercise') {
        for (let i = n - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [order[i], order[j]] = [order[j], order[i]];
        }
      }

      return {
        packageId,
        packageTitle: detail.package.nama,
        packageDir: detail.package.dir_path,
        step,
        mode,
        order,
        shuffleChoices,
      };
    } catch (e) {
      return rejectWithValue(String(e));
    }
  },
);

export const submitAnswer = createAsyncThunk(
  'exercise/submitAnswer',
  async (
    { questionId }: { questionId: string },
    { getState, rejectWithValue },
  ) => {
    try {
      const state = (getState() as { exercise: ExerciseState }).exercise;
      const q = state.questions.find((x) => x.id === questionId);
      const ua = state.answers[questionId];
      if (!q || !ua) return rejectWithValue('no question or answer');
      const isCorrect = await api.checkAnswer(q, ua);
      return { questionId, isCorrect };
    } catch (e) {
      return rejectWithValue(String(e));
    }
  },
);

export const finishExercise = createAsyncThunk(
  'exercise/finish',
  async (_: void, { getState, rejectWithValue }) => {
    try {
      const state = (getState() as { exercise: ExerciseState }).exercise;
      const step = state.step;
      if (!step || !state.packageId) return rejectWithValue('no active step');

      const finishedAt = new Date().toISOString();
      let score = 0;
      let total = 0;
      const answers = state.questions.map((q) => {
        const isCorrect = state.correctness[q.id] ?? false;
        total += q.bobot;
        if (isCorrect) score += q.bobot;
        return {
          question_id: q.id,
          user_answer: state.answers[q.id] ?? { kind: 'unanswered' as const },
          is_correct: isCorrect,
          bobot: q.bobot,
        };
      });
      const percentage = total === 0 ? 0 : (score / total) * 100;

      const attempt: Attempt = {
        id: null,
        package_id: state.packageId,
        step_id: step.id,
        package_title: state.packageTitle ?? '',
        step_title: step.title,
        started_at: state.startedAt ?? finishedAt,
        finished_at: finishedAt,
        score,
        total,
        percentage,
        answers,
      };
      const id = await api.saveAttempt(attempt);
      return { ...attempt, id };
    } catch (e) {
      return rejectWithValue(String(e));
    }
  },
);

const exerciseSlice = createSlice({
  name: 'exercise',
  initialState,
  reducers: {
    setAnswer(state, action: PayloadAction<{ qid: string; answer: UserAnswer }>) {
      state.answers[action.payload.qid] = action.payload.answer;
    },
    clearAnswer(state, action: PayloadAction<string>) {
      delete state.answers[action.payload];
      delete state.submitted[action.payload];
      delete state.correctness[action.payload];
    },
    markSubmitted(state, action: PayloadAction<{ qid: string; isCorrect: boolean }>) {
      state.submitted[action.payload.qid] = true;
      state.correctness[action.payload.qid] = action.payload.isCorrect;
    },
    goToQuestion(state, action: PayloadAction<number>) {
      if (action.payload >= 0 && action.payload < state.questions.length) {
        state.currentIdx = action.payload;
      }
    },
    nextQuestion(state) {
      if (state.currentIdx < state.questions.length - 1) state.currentIdx++;
    },
    prevQuestion(state) {
      if (state.currentIdx > 0) state.currentIdx--;
    },
    // Flashcard unlimited
    flipFlashcard(state) {
      state.flashcardFlipped = !state.flashcardFlipped;
    },
    nextFlashcard(state) {
      const n = state.questions.length;
      if (n === 0) return;
      state.flashcardIdx = (state.flashcardIdx + 1) % n;
      state.flashcardFlipped = false;
    },
    prevFlashcard(state) {
      const n = state.questions.length;
      if (n === 0) return;
      state.flashcardIdx = (state.flashcardIdx - 1 + n) % n;
      state.flashcardFlipped = false;
    },
    shuffleFlashcards(state) {
      const n = state.questions.length;
      const order = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      state.flashcardOrder = order;
      state.flashcardIdx = 0;
      state.flashcardFlipped = false;
    },
    resetExercise() {
      return initialState;
    },
  },
  extraReducers: (b) => {
    b.addCase(startStep.pending, (s) => {
      s.status = 'loading';
      s.error = null;
    })
      .addCase(startStep.fulfilled, (s, a) => {
        const { packageId, packageTitle, packageDir, step, mode, order, shuffleChoices } = a.payload;
        s.packageId = packageId;
        s.packageTitle = packageTitle;
        s.packageDir = packageDir;
        s.step = step;
        s.mode = mode;
        s.questions = step.questions;
        s.shuffledOrder = order;
        s.currentIdx = 0;
        s.answers = {};
        s.correctness = {};
        s.submitted = {};
        s.startedAt = new Date().toISOString();
        s.finishedAt = null;
        s.status = 'ready';
        s.error = null;
        s.shuffleChoices = shuffleChoices;
        s.flashcardIdx = 0;
        s.flashcardFlipped = false;
        s.flashcardOrder = step.questions.map((_, i) => i);
        s.attemptId = null;
      })
      .addCase(startStep.rejected, (s, a) => {
        s.status = 'error';
        s.error = a.payload as string || a.error.message || 'Unknown';
      })
      .addCase(submitAnswer.fulfilled, (s, a) => {
        s.submitted[a.payload.questionId] = true;
        s.correctness[a.payload.questionId] = a.payload.isCorrect;
      })
      .addCase(finishExercise.fulfilled, (s, a) => {
        s.status = 'finished';
        s.finishedAt = a.payload.finished_at;
        s.attemptId = a.payload.id;
      })
      .addCase(finishExercise.rejected, (s, a) => {
        s.status = 'error';
        s.error = a.payload as string || 'Failed to save attempt';
      });
  },
});

export const {
  setAnswer,
  clearAnswer,
  markSubmitted,
  goToQuestion,
  nextQuestion,
  prevQuestion,
  flipFlashcard,
  nextFlashcard,
  prevFlashcard,
  shuffleFlashcards,
  resetExercise,
} = exerciseSlice.actions;

export default exerciseSlice.reducer;

/** Question yang ditampilkan saat ini (dengan shuffle order). */
export function selectCurrentQuestion(state: { exercise: ExerciseState }): Question | null {
  const { questions, shuffledOrder, currentIdx } = state.exercise;
  if (!shuffledOrder || questions.length === 0) return null;
  const realIdx = shuffledOrder[currentIdx];
  return questions[realIdx] ?? null;
}

export function selectShuffledQuestions(state: { exercise: ExerciseState }): Question[] {
  const { questions, shuffledOrder } = state.exercise;
  if (!shuffledOrder) return questions;
  return shuffledOrder.map((i) => questions[i]).filter(Boolean);
}
