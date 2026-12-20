import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  setLanguage,
  setTheme,
  completeOnboarding,
  persistSetting,
  type ThemeMode,
} from '../store/slices/settingsSlice';
import { LANGUAGES } from '../lib/i18n';
import { pushToast } from '../store/slices/uiSlice';

export function WelcomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { language, theme } = useAppSelector((s) => s.settings);
  const [step, setStep] = useState<'intro' | 'setup'>('intro');

  const finish = async () => {
    dispatch(completeOnboarding());
    await Promise.all([
      dispatch(persistSetting({ key: 'language', value: language })),
      dispatch(persistSetting({ key: 'theme', value: theme })),
      dispatch(persistSetting({ key: 'onboarding_complete', value: 'true' })),
    ]);
    navigate('/home', { replace: true });
  };

  if (step === 'intro') {
    return (
      <div className="app-shell">
        <div className="content" style={{ paddingTop: 48, textAlign: 'center' }}>
          <h1 style={{ fontSize: 32, marginBottom: 8 }}>{t('welcome.title')}</h1>
          <p style={{ color: 'var(--on-surface-variant)', marginBottom: 32 }}>
            {t('welcome.tagline')}
          </p>
          <div style={{ textAlign: 'left', maxWidth: 360, margin: '0 auto 32px' }}>
            <p>✅ {t('welcome.feature_1')}</p>
            <p>✅ {t('welcome.feature_2')}</p>
            <p>✅ {t('welcome.feature_3')}</p>
          </div>
          <button
            className="btn btn-primary btn-block"
            onClick={() => setStep('setup')}
            style={{ marginBottom: 8 }}
          >
            {t('welcome.start')}
          </button>
          <button
            className="btn btn-outline btn-block"
            onClick={() => dispatch(pushToast({ message: t('welcome.google.soon'), kind: 'info' }))}
          >
            {t('welcome.google')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <div className="content">
        <h1 style={{ marginBottom: 24 }}>{t('welcome.setup_language')}</h1>
        <div className="settings-row">
          <span>{t('settings.language')}</span>
          <select
            value={language}
            onChange={(e) => dispatch(setLanguage(e.target.value))}
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
        </div>

        <h2 style={{ marginTop: 32, marginBottom: 12 }}>{t('welcome.setup_theme')}</h2>
        <div className="settings-row">
          <span>{t('settings.theme')}</span>
          <select
            value={theme}
            onChange={(e) => dispatch(setTheme(e.target.value as ThemeMode))}
          >
            <option value="light">{t('settings.theme.light')}</option>
            <option value="dark">{t('settings.theme.dark')}</option>
            <option value="auto">{t('settings.theme.auto')}</option>
          </select>
        </div>

        <button className="btn btn-primary btn-block" style={{ marginTop: 32 }} onClick={finish}>
          {t('welcome.start')}
        </button>
      </div>
    </div>
  );
}
