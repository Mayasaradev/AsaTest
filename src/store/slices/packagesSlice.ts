import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { api } from '../../lib/api/tauri';
import { parseTags, type PackageRow } from '../../lib/types';

export type FilterType = 'all' | 'materi' | 'soal' | 'flashcard';
export type FilterDate = 'all' | '7d' | '30d' | '90d';
export type SortBy = 'name-asc' | 'name-desc' | 'date-desc' | 'date-asc';

export interface PackagesState {
  list: PackageRow[];
  loading: boolean;
  error: string | null;
  search: string;
  filterType: FilterType;
  filterDate: FilterDate;
  sortBy: SortBy;
}

const initialState: PackagesState = {
  list: [],
  loading: false,
  error: null,
  search: '',
  filterType: 'all',
  filterDate: 'all',
  sortBy: 'date-desc',
};

export const fetchPackages = createAsyncThunk('packages/fetch', async () => {
  return api.listPackages();
});

export const deletePackage = createAsyncThunk(
  'packages/delete',
  async (id: string) => {
    await api.deletePackage(id);
    return id;
  },
);

const packagesSlice = createSlice({
  name: 'packages',
  initialState,
  reducers: {
    setSearch: (state, action: PayloadAction<string>) => {
      state.search = action.payload;
    },
    setFilterType: (state, action: PayloadAction<FilterType>) => {
      state.filterType = action.payload;
    },
    setFilterDate: (state, action: PayloadAction<FilterDate>) => {
      state.filterDate = action.payload;
    },
    setSortBy: (state, action: PayloadAction<SortBy>) => {
      state.sortBy = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchPackages.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPackages.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload;
      })
      .addCase(fetchPackages.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message ?? 'Unknown error';
      })
      .addCase(deletePackage.fulfilled, (state, action) => {
        state.list = state.list.filter((p) => p.id !== action.payload);
      });
  },
});

export const { setSearch, setFilterType, setFilterDate, setSortBy } =
  packagesSlice.actions;

export default packagesSlice.reducer;

/** Pure selector: filter + sort packages in-memory. */
export function selectFilteredPackages(state: { packages: PackagesState }): PackageRow[] {
  const { list, search, filterType, filterDate, sortBy } = state.packages;

  let out = list.slice();

  const q = search.trim().toLowerCase();
  if (q) {
    out = out.filter(
      (p) =>
        p.nama.toLowerCase().includes(q) ||
        (p.deskripsi ?? '').toLowerCase().includes(q),
    );
  }

  if (filterType !== 'all') {
    if (filterType === 'flashcard') {
      // Flashcard packages detected by tags or all-question type — basic heuristic.
      out = out.filter((p) => parseTags(p.tags_json).includes('flashcard'));
    } else {
      out = out.filter((p) => p.tipe === filterType);
    }
  }

  if (filterDate !== 'all') {
    const now = Date.now();
    const ms = { '7d': 7 * 86400e3, '30d': 30 * 86400e3, '90d': 90 * 86400e3 }[filterDate];
    const cutoff = now - ms;
    out = out.filter((p) => new Date(p.created_at).getTime() >= cutoff);
  }

  out.sort((a, b) => {
    switch (sortBy) {
      case 'name-asc':
        return a.nama.localeCompare(b.nama);
      case 'name-desc':
        return b.nama.localeCompare(a.nama);
      case 'date-asc':
        return a.created_at.localeCompare(b.created_at);
      case 'date-desc':
      default:
        return b.created_at.localeCompare(a.created_at);
    }
  });

  return out;
}
