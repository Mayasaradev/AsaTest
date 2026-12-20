import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { editorApi } from '../../lib/api/tauri';
import {
  emptyEditorMeta,
  generateToml,
  parseJsonl,
  serializeJsonl,
  type EditorMeta,
  type EditorStep,
  type EditorValidationPreview,
  type Question,
} from '../../lib/types';

interface EditorState {
  loading: boolean;
  loaded: boolean;
  saving: boolean;
  error: string | null;
  dirty: boolean;

  meta: EditorMeta;
  steps: EditorStep[];
  files: Record<string, string>;

  activeTab: 'gui' | 'code';
  activeFile: string | null;
  expandedStepPath: string | null;
  editingPackageId: string | null;

  validation: EditorValidationPreview | null;
}

const initialState: EditorState = {
  loading: false,
  loaded: false,
  saving: false,
  error: null,
  dirty: false,
  meta: emptyEditorMeta(),
  steps: [],
  files: {},
  activeTab: 'gui',
  activeFile: 'config.toml',
  expandedStepPath: null,
  editingPackageId: null,
  validation: null,
};

const stateUtils = {
  syncToml(state: EditorState) {
    state.files['config.toml'] = generateToml(state.meta, state.steps);
  },
};

export const loadPackageForEdit = createAsyncThunk(
  'editor/loadForEdit',
  async (packageId: string, { rejectWithValue }) => {
    try {
      const files = await editorApi.readPackage(packageId);
      const tomlRaw = files['config.toml'];
      if (!tomlRaw) return rejectWithValue('config.toml missing');
      const parsed = await editorApi.parseToml(tomlRaw);
      const meta: EditorMeta = {
        id: parsed.meta.id,
        nama: parsed.meta.nama,
        deskripsi: parsed.meta.deskripsi ?? '',
        versi: parsed.meta.versi,
        tipe: parsed.meta.tipe,
        bahasa: parsed.meta.bahasa ?? '',
        tags: parsed.meta.tags ?? [],
        author: {
          nama: parsed.meta.author?.nama ?? '',
          email: parsed.meta.author?.email ?? '',
          url: parsed.meta.author?.url ?? '',
          github: parsed.meta.author?.github ?? '',
        },
        crypto: parsed.meta.crypto ?? {},
      };
      const steps: EditorStep[] = parsed.steps.map((s) => ({
        path: s.path,
        title: s.title ?? '',
        jenis: s.jenis,
      }));
      return { files, meta, steps, packageId };
    } catch (e) {
      return rejectWithValue(String(e));
    }
  },
);

export const saveEditorPackage = createAsyncThunk(
  'editor/save',
  async (_: void, { getState, rejectWithValue }) => {
    try {
      const s = (getState() as { editor: EditorState }).editor;
      // Ensure config.toml is up-to-date
      const files = { ...s.files, 'config.toml': generateToml(s.meta, s.steps) };
      const row = await editorApi.savePackage(files);
      return row;
    } catch (e) {
      return rejectWithValue(String(e));
    }
  },
);

export const validateEditor = createAsyncThunk(
  'editor/validate',
  async (_: void, { getState }) => {
    const s = (getState() as { editor: EditorState }).editor;
    const files = { ...s.files, 'config.toml': generateToml(s.meta, s.steps) };
    return editorApi.validateFiles(files);
  },
);

const editorSlice = createSlice({
  name: 'editor',
  initialState,
  reducers: {
    initNewPackage(state) {
      state.meta = emptyEditorMeta();
      state.steps = [];
      state.files = { 'config.toml': generateToml(state.meta, state.steps) };
      state.editingPackageId = null;
      state.activeTab = 'gui';
      state.activeFile = 'config.toml';
      state.expandedStepPath = null;
      state.dirty = false;
      state.error = null;
      state.validation = null;
      state.loaded = true;
    },
    setActiveTab(state, a: PayloadAction<'gui' | 'code'>) {
      state.activeTab = a.payload;
      // Sync: if leaving GUI, commit meta/steps → config.toml
      if (a.payload === 'code') {
        stateUtils.syncToml(state);
      }
    },
    setActiveFile(state, a: PayloadAction<string>) {
      state.activeFile = a.payload;
    },
    setExpandedStep(state, a: PayloadAction<string | null>) {
      state.expandedStepPath = a.payload;
    },
    updateMeta(state, a: PayloadAction<Partial<EditorMeta>>) {
      state.meta = { ...state.meta, ...a.payload };
      stateUtils.syncToml(state);
      state.dirty = true;
    },
    updateStep(state, a: PayloadAction<{ path: string; patch: Partial<EditorStep> }>) {
      const idx = state.steps.findIndex((s) => s.path === a.payload.path);
      if (idx === -1) return;
      const oldPath = state.steps[idx].path;
      const newStep = { ...state.steps[idx], ...a.payload.patch };
      state.steps[idx] = newStep;
      if (newStep.path !== oldPath && state.files[oldPath] !== undefined) {
        state.files[newStep.path] = state.files[oldPath];
        delete state.files[oldPath];
        if (state.activeFile === oldPath) state.activeFile = newStep.path;
      }
      stateUtils.syncToml(state);
      state.dirty = true;
    },
    addStep(state, a: PayloadAction<EditorStep>) {
      const exists = state.steps.some((s) => s.path === a.payload.path);
      if (exists) return;
      state.steps.push(a.payload);
      if (state.files[a.payload.path] === undefined) {
        state.files[a.payload.path] = a.payload.jenis === 'materi' ? '# Judul Materi\n\nIsi materi di sini.\n' : '';
      }
      stateUtils.syncToml(state);
      state.dirty = true;
      state.expandedStepPath = a.payload.path;
    },
    removeStep(state, a: PayloadAction<string>) {
      state.steps = state.steps.filter((s) => s.path !== a.payload);
      delete state.files[a.payload];
      if (state.activeFile === a.payload) state.activeFile = 'config.toml';
      if (state.expandedStepPath === a.payload) state.expandedStepPath = null;
      stateUtils.syncToml(state);
      state.dirty = true;
    },
    updateFile(state, a: PayloadAction<{ path: string; content: string }>) {
      state.files[a.payload.path] = a.payload.content;
      state.dirty = true;
    },
    addFile(state, a: PayloadAction<string>) {
      if (state.files[a.payload] === undefined) {
        state.files[a.payload] = '';
      }
      state.activeFile = a.payload;
      state.dirty = true;
    },
    removeFile(state, a: PayloadAction<string>) {
      if (a.payload === 'config.toml') return;
      delete state.files[a.payload];
      if (state.activeFile === a.payload) state.activeFile = 'config.toml';
      state.dirty = true;
    },
    addQuestion(state, a: PayloadAction<{ stepPath: string; question: Question }>) {
      const content = state.files[a.payload.stepPath] ?? '';
      const qs = parseJsonl(content);
      qs.push(a.payload.question);
      state.files[a.payload.stepPath] = serializeJsonl(qs);
      state.dirty = true;
    },
    updateQuestion(
      state,
      a: PayloadAction<{ stepPath: string; idx: number; question: Question }>,
    ) {
      const content = state.files[a.payload.stepPath] ?? '';
      const qs = parseJsonl(content);
      if (a.payload.idx < 0 || a.payload.idx >= qs.length) return;
      qs[a.payload.idx] = a.payload.question;
      state.files[a.payload.stepPath] = serializeJsonl(qs);
      state.dirty = true;
    },
    removeQuestion(state, a: PayloadAction<{ stepPath: string; idx: number }>) {
      const content = state.files[a.payload.stepPath] ?? '';
      const qs = parseJsonl(content);
      if (a.payload.idx < 0 || a.payload.idx >= qs.length) return;
      qs.splice(a.payload.idx, 1);
      state.files[a.payload.stepPath] = serializeJsonl(qs);
      state.dirty = true;
    },
    clearDirty(state) {
      state.dirty = false;
    },
    clearValidation(state) {
      state.validation = null;
    },
  },
  extraReducers: (b) => {
    b.addCase(loadPackageForEdit.pending, (s) => {
      s.loading = true;
      s.error = null;
    })
      .addCase(loadPackageForEdit.fulfilled, (s, a) => {
        s.loading = false;
        s.loaded = true;
        s.files = a.payload.files;
        s.meta = a.payload.meta;
        s.steps = a.payload.steps;
        s.editingPackageId = a.payload.packageId;
        s.activeTab = 'gui';
        s.activeFile = 'config.toml';
        s.expandedStepPath = a.payload.steps[0]?.path ?? null;
        s.dirty = false;
      })
      .addCase(loadPackageForEdit.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload as string || a.error.message || 'Load failed';
      })
      .addCase(saveEditorPackage.pending, (s) => {
        s.saving = true;
        s.error = null;
      })
      .addCase(saveEditorPackage.fulfilled, (s) => {
        s.saving = false;
        s.dirty = false;
      })
      .addCase(saveEditorPackage.rejected, (s, a) => {
        s.saving = false;
        s.error = a.payload as string || 'Save failed';
      })
      .addCase(validateEditor.fulfilled, (s, a) => {
        s.validation = a.payload;
      });
  },
});

export const {
  initNewPackage,
  setActiveTab,
  setActiveFile,
  setExpandedStep,
  updateMeta,
  updateStep,
  addStep,
  removeStep,
  updateFile,
  addFile,
  removeFile,
  addQuestion,
  updateQuestion,
  removeQuestion,
  clearDirty,
  clearValidation,
} = editorSlice.actions;

export default editorSlice.reducer;
