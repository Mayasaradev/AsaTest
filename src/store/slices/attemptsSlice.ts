import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../lib/api/tauri';
import type { Attempt, AttemptSummary } from '../../lib/types';

export interface AttemptsState {
  list: AttemptSummary[];
  current: Attempt | null;
  loading: boolean;
  error: string | null;
}

const initialState: AttemptsState = {
  list: [],
  current: null,
  loading: false,
  error: null,
};

export const fetchAttempts = createAsyncThunk(
  'attempts/fetch',
  async (packageId?: string) => api.listAttempts(packageId),
);

export const fetchAttemptDetail = createAsyncThunk(
  'attempts/fetchDetail',
  async (id: number) => api.getAttempt(id),
);

export const deleteAttemptThunk = createAsyncThunk(
  'attempts/delete',
  async (id: number) => {
    await api.deleteAttempt(id);
    return id;
  },
);

const attemptsSlice = createSlice({
  name: 'attempts',
  initialState,
  reducers: {
    clearCurrent(state) {
      state.current = null;
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchAttempts.pending, (s) => {
      s.loading = true;
      s.error = null;
    })
      .addCase(fetchAttempts.fulfilled, (s, a) => {
        s.loading = false;
        s.list = a.payload;
      })
      .addCase(fetchAttempts.rejected, (s, a) => {
        s.loading = false;
        s.error = a.error.message ?? 'Failed';
      })
      .addCase(fetchAttemptDetail.fulfilled, (s, a) => {
        s.current = a.payload;
      })
      .addCase(deleteAttemptThunk.fulfilled, (s, a) => {
        s.list = s.list.filter((x) => x.id !== a.payload);
      });
  },
});

export const { clearCurrent } = attemptsSlice.actions;
export default attemptsSlice.reducer;
