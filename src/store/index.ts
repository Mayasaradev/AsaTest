import { configureStore, type Middleware } from '@reduxjs/toolkit';
import packagesReducer from './slices/packagesSlice';
import settingsReducer from './slices/settingsSlice';
import uiReducer, { pushLog } from './slices/uiSlice';
import exerciseReducer from './slices/exerciseSlice';
import attemptsReducer from './slices/attemptsSlice';
import syncReducer from './slices/syncSlice';
import editorReducer from './slices/editorSlice';
import syncReducer2 from './slices/syncSlice';

/** Auto-log any rejected thunk. Catches import, save, network errors. */
const loggerMiddleware: Middleware = (store) => (next) => (action) => {
  const result = next(action);
  const a = action as { type?: string; payload?: unknown; error?: { message?: string } };
  if (a.type && a.type.endsWith('/rejected')) {
    const msg =
      (typeof a.payload === 'string' ? a.payload : null) ||
      a.error?.message ||
      'unknown error';
    store.dispatch(pushLog({ level: 'error', message: `${a.type}: ${msg}` }));
  }
  return result;
};

export const store = configureStore({
  reducer: {
    packages: packagesReducer,
    settings: settingsReducer,
    ui: uiReducer,
    exercise: exerciseReducer,
    attempts: attemptsReducer,
    sync: syncReducer2,
    editor: editorReducer,
  },
  middleware: (getDefault) => getDefault().concat(loggerMiddleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
