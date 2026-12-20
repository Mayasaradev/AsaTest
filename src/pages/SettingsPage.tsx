import { useTranslation } from 'react-i18next';
import { AppBar } from '../components/AppBar';
import { BottomNav } from '../components/BottomNav';
import { AppearanceSection } from './settings/AppearanceSection';
import { LanguageSection } from './settings/LanguageSection';
import { ExerciseSection } from './settings/ExerciseSection';
import { DataSection } from './settings/DataSection';
import { SyncSection } from './settings/SyncSection';
import { DonateSection } from './settings/DonateSection';
import { LicenseSection } from './settings/LicenseSection';
import { LogSection } from './settings/LogSection';
import { AboutSection } from './settings/AboutSection';

export function SettingsPage() {
  const { t } = useTranslation();

  return (
    <div className="app-shell">
      <AppBar title={t('settings.title')} />

      <div className="content">
        <AppearanceSection />
        <LanguageSection />
        <ExerciseSection />
        <DataSection />
        <SyncSection />
        <DonateSection />
        <LicenseSection />
        <LogSection />
        <AboutSection />
      </div>

      <BottomNav />
    </div>
  );
}
