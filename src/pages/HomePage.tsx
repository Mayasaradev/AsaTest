import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  fetchPackages,
  selectFilteredPackages,
  setSearch,
  setFilterType,
  setFilterDate,
  setSortBy,
  type FilterType,
  type FilterDate,
  type SortBy,
} from '../store/slices/packagesSlice';
import { AppBar } from '../components/AppBar';
import { BottomNav } from '../components/BottomNav';
import { PackageCard } from '../components/PackageCard';

const FILTER_TYPES: FilterType[] = ['all', 'materi', 'soal', 'flashcard'];
const FILTER_DATES: FilterDate[] = ['all', '7d', '30d', '90d'];
const SORTS: SortBy[] = ['date-desc', 'date-asc', 'name-asc', 'name-desc'];

export function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { loading, error, search, filterType, filterDate, sortBy } =
    useAppSelector((s) => s.packages);
  const filtered = useAppSelector(selectFilteredPackages);

  useEffect(() => {
    dispatch(fetchPackages());
  }, [dispatch]);

  return (
    <div className="app-shell">
      <AppBar title={t('app.name')} />

      <div className="content">
        <div className="search-wrapper">
          <span>🔍</span>
          <input
            value={search}
            onChange={(e) => dispatch(setSearch(e.target.value))}
            placeholder={t('home.search_placeholder')}
          />
        </div>

        <div className="filter-chips">
          {FILTER_TYPES.map((f) => (
            <button
              key={f}
              className={`chip ${filterType === f ? 'active' : ''}`}
              onClick={() => dispatch(setFilterType(f))}
            >
              {t(`home.filter.${f}`)}
            </button>
          ))}
        </div>

        <div className="filter-chips">
          {FILTER_DATES.map((d) => (
            <button
              key={d}
              className={`chip ${filterDate === d ? 'active' : ''}`}
              onClick={() => dispatch(setFilterDate(d))}
            >
              {t(`home.filter.date_${d}`)}
            </button>
          ))}
        </div>

        <div style={{ marginBottom: 12 }}>
          <select
            value={sortBy}
            onChange={(e) => dispatch(setSortBy(e.target.value as SortBy))}
            style={{
              padding: '6px 12px',
              borderRadius: 999,
              border: '1px solid var(--hairline-strong)',
              background: 'var(--surface-card)',
              color: 'var(--on-surface)',
              fontSize: 13,
            }}
          >
            {SORTS.map((s) => (
              <option key={s} value={s}>{t(`home.sort.${s.replace('-', '_')}`)}</option>
            ))}
          </select>
        </div>

        {loading && <p>{t('home.loading')}</p>}

        {error && (
          <div className="error-box">
            <strong>{t('home.error_load')}:</strong> {error}
            <button
              className="btn btn-outline"
              style={{ marginTop: 8, height: 36 }}
              onClick={() => dispatch(fetchPackages())}
            >
              {t('home.retry')}
            </button>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="empty-state">
            {search || filterType !== 'all' || filterDate !== 'all'
              ? t('home.empty_filtered')
              : t('home.empty')}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map((pkg) => (
            <PackageCard key={pkg.id} pkg={pkg} />
          ))}
        </div>
      </div>

      <button className="fab" onClick={() => navigate('/add-package')}>
        + {t('home.add_package')}
      </button>

      <BottomNav />
    </div>
  );
}
