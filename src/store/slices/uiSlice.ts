import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface Toast {
  id: string;
  message: string;
  kind: 'info' | 'success' | 'error';
}

export interface LogEntry {
  id: string;
  ts: number;
  level: 'info' | 'warn' | 'error';
  message: string;
}

interface UiState {
  toasts: Toast[];
  logs: LogEntry[];
}

const MAX_LOGS = 500;
const initialState: UiState = { toasts: [], logs: [] };

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    pushToast: (state, action: PayloadAction<Omit<Toast, 'id'>>) => {
      state.toasts.push({ ...action.payload, id: crypto.randomUUID() });
    },
    dismissToast: (state, action: PayloadAction<string>) => {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
    pushLog: (state, action: PayloadAction<{ level: LogEntry['level']; message: string }>) => {
      state.logs.push({
        id: crypto.randomUUID(),
        ts: Date.now(),
        level: action.payload.level,
        message: action.payload.message,
      });
      if (state.logs.length > MAX_LOGS) {
        state.logs = state.logs.slice(-MAX_LOGS);
      }
    },
    clearLogs: (state) => {
      state.logs = [];
    },
  },
});

export const { pushToast, dismissToast, pushLog, clearLogs } = uiSlice.actions;
export default uiSlice.reducer;
