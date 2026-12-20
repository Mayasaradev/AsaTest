import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { invoke } from '@tauri-apps/api/core';

export interface SyncStatus {
  configured: boolean;
  signed_in: boolean;
  email: string | null;
  last_sync: string | null;
  signed_in_at: string | null;
}

export interface RemoteInfo {
  exists: boolean;
  size: number | null;
  modified_time: string | null;
}

export interface SyncState {
  loading: boolean;
  signingIn: boolean;
  pushing: boolean;
  pulling: boolean;
  status: SyncStatus | null;
  remote: RemoteInfo | null;
  error: string | null;
}

const initialState: SyncState = {
  loading: false,
  signingIn: false,
  pushing: false,
  pulling: false,
  status: null,
  remote: null,
  error: null,
};

export const fetchSyncStatus = createAsyncThunk('sync/status', async () => {
  return invoke<SyncStatus>('sync_status');
});

export const fetchRemoteInfo = createAsyncThunk('sync/remote', async () => {
  return invoke<RemoteInfo>('drive_remote_info', { fileName: 'asatest-sync.zip' });
});

export const signInGoogle = createAsyncThunk(
  'sync/signIn',
  async (_, { rejectWithValue }) => {
    try {
      const email = await invoke<string>('google_sign_in');
      return email;
    } catch (e) {
      return rejectWithValue(String(e));
    }
  },
);

export const signOutGoogle = createAsyncThunk('sync/signOut', async () => {
  await invoke<void>('google_sign_out');
});

export const pushSync = createAsyncThunk(
  'sync/push',
  async (_, { rejectWithValue }) => {
    try {
      return await invoke<{ bytes_uploaded: number; action: string }>('sync_push');
    } catch (e) {
      return rejectWithValue(String(e));
    }
  },
);

export const pullSync = createAsyncThunk(
  'sync/pull',
  async (_, { rejectWithValue }) => {
    try {
      return await invoke<{ bytes_downloaded: number }>('sync_pull');
    } catch (e) {
      return rejectWithValue(String(e));
    }
  },
);

const syncSlice = createSlice({
  name: 'sync',
  initialState,
  reducers: {
    clearSyncError(state) {
      state.error = null;
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchSyncStatus.pending, (s) => {
      s.loading = true;
    })
      .addCase(fetchSyncStatus.fulfilled, (s, a) => {
        s.loading = false;
        s.status = a.payload;
      })
      .addCase(fetchSyncStatus.rejected, (s) => {
        s.loading = false;
      })
      .addCase(fetchRemoteInfo.fulfilled, (s, a) => {
        s.remote = a.payload;
      })
      .addCase(signInGoogle.pending, (s) => {
        s.signingIn = true;
        s.error = null;
      })
      .addCase(signInGoogle.fulfilled, (s) => {
        s.signingIn = false;
      })
      .addCase(signInGoogle.rejected, (s, a) => {
        s.signingIn = false;
        s.error = a.payload as string || 'Sign in failed';
      })
      .addCase(signOutGoogle.fulfilled, (s) => {
        s.status = { configured: true, signed_in: false, email: null, last_sync: null, signed_in_at: null };
        s.remote = null;
      })
      .addCase(pushSync.pending, (s) => {
        s.pushing = true;
        s.error = null;
      })
      .addCase(pushSync.fulfilled, (s) => {
        s.pushing = false;
      })
      .addCase(pushSync.rejected, (s, a) => {
        s.pushing = false;
        s.error = a.payload as string || 'Push failed';
      })
      .addCase(pullSync.pending, (s) => {
        s.pulling = true;
        s.error = null;
      })
      .addCase(pullSync.fulfilled, (s) => {
        s.pulling = false;
      })
      .addCase(pullSync.rejected, (s, a) => {
        s.pulling = false;
        s.error = a.payload as string || 'Pull failed';
      });
  },
});

export const { clearSyncError } = syncSlice.actions;
export default syncSlice.reducer;
