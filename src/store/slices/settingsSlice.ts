import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { api } from '../../lib/api/tauri';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type FontSize = 'sm' | 'md' | 'lg';
export type ExplanationMode = 'per-question' | 'end';

export interface SettingsState {
  language: string;
  theme: ThemeMode;
  primaryColor: string | null; // null = use theme default
  fontFamily: string;
  fontSize: FontSize;
  onboardingComplete: boolean;
  loaded: boolean;

  // Exercise settings
  shuffleQuestions: boolean;
  shuffleChoices: boolean;
  showHintBeforeAnswer: boolean;
  explanationMode: ExplanationMode;
  defaultTimerPerQuestion: number; // 0 = no timer
  skipWithoutAnswer: boolean;

  // TTS
  ttsAutoPlay: boolean;
  ttsVoice: string | null;

  // Sync (Fase 8)
  autoSync: boolean;
}

const initialState: SettingsState = {
  language: 'id',
  theme: 'auto',
  primaryColor: null,
  fontFamily: 'inter',
  fontSize: 'md',
  onboardingComplete: false,
  loaded: false,

  shuffleQuestions: false,
  shuffleChoices: false,
  showHintBeforeAnswer: true,
  explanationMode: 'per-question',
  defaultTimerPerQuestion: 0,
  skipWithoutAnswer: false,

  ttsAutoPlay: true,
  ttsVoice: null,

  autoSync: false,
};

export const loadSettings = createAsyncThunk('settings/load', async () => {
  return api.settingsGetAll();
});

export const persistSetting = createAsyncThunk(
  'settings/persist',
  async ({ key, value }: { key: string; value: string }) => {
    await api.settingsSet(key, value);
    return { key, value };
  },
);

function applyLoaded(state: SettingsState, m: Record<string, string>) {
  if (m.language) state.language = m.language;
  if (m.theme === 'light' || m.theme === 'dark' || m.theme === 'auto') {
    state.theme = m.theme;
  }
  state.primaryColor = m.primary_color || null;
  if (m.font_family) state.fontFamily = m.font_family;
  if (m.font_size === 'sm' || m.font_size === 'md' || m.font_size === 'lg') {
    state.fontSize = m.font_size;
  }
  if (m.onboarding_complete === 'true') state.onboardingComplete = true;
  state.shuffleQuestions = m.shuffle_questions === 'true';
  state.shuffleChoices = m.shuffle_choices === 'true';
  state.showHintBeforeAnswer = m.show_hint_before_answer !== 'false';
  if (m.explanation_mode === 'per-question' || m.explanation_mode === 'end') {
    state.explanationMode = m.explanation_mode;
  }
  const timer = Number(m.default_timer_per_question || '0');
  if (!Number.isNaN(timer)) state.defaultTimerPerQuestion = timer;
  state.skipWithoutAnswer = m.skip_without_answer === 'true';
  state.ttsAutoPlay = m.tts_auto_play !== 'false';
  state.ttsVoice = m.tts_voice || null;
  state.autoSync = m.auto_sync === 'true';
  state.loaded = true;
}

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    setLanguage: (s, a: PayloadAction<string>) => { s.language = a.payload; },
    setTheme: (s, a: PayloadAction<ThemeMode>) => { s.theme = a.payload; },
    setPrimaryColor: (s, a: PayloadAction<string | null>) => { s.primaryColor = a.payload; },
    setFontFamily: (s, a: PayloadAction<string>) => { s.fontFamily = a.payload; },
    setFontSize: (s, a: PayloadAction<FontSize>) => { s.fontSize = a.payload; },
    setShuffleQuestions: (s, a: PayloadAction<boolean>) => { s.shuffleQuestions = a.payload; },
    setShuffleChoices: (s, a: PayloadAction<boolean>) => { s.shuffleChoices = a.payload; },
    setShowHintBeforeAnswer: (s, a: PayloadAction<boolean>) => { s.showHintBeforeAnswer = a.payload; },
    setExplanationMode: (s, a: PayloadAction<ExplanationMode>) => { s.explanationMode = a.payload; },
    setDefaultTimerPerQuestion: (s, a: PayloadAction<number>) => { s.defaultTimerPerQuestion = a.payload; },
    setSkipWithoutAnswer: (s, a: PayloadAction<boolean>) => { s.skipWithoutAnswer = a.payload; },
    setTtsAutoPlay: (s, a: PayloadAction<boolean>) => { s.ttsAutoPlay = a.payload; },
    setAutoSync: (s, a: PayloadAction<boolean>) => { s.autoSync = a.payload; },
    completeOnboarding: (s) => { s.onboardingComplete = true; },
  },
  extraReducers: (b) => {
    b.addCase(loadSettings.fulfilled, (s, a) => { applyLoaded(s, a.payload); })
     .addCase(loadSettings.rejected, (s) => { s.loaded = true; });
  },
});

export const {
  setLanguage, setTheme, setPrimaryColor, setFontFamily, setFontSize,
  setShuffleQuestions, setShuffleChoices, setShowHintBeforeAnswer,
  setExplanationMode, setDefaultTimerPerQuestion, setSkipWithoutAnswer,
  setTtsAutoPlay, setAutoSync, completeOnboarding,
} = settingsSlice.actions;

export default settingsSlice.reducer;
