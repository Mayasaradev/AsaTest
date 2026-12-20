import { useTranslation } from 'react-i18next';
import { AppBar } from '../components/AppBar';
import { BottomNav } from '../components/BottomNav';

export function ProfilePage() {
  const { t } = useTranslation();
  return (
    <div className="app-shell">
      <AppBar title={t('nav.profile')} />
      <div className="content">
        <div className="empty-state">
          <em>Profil lokal akan diisi di Fase 7 (Settings full).</em>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
