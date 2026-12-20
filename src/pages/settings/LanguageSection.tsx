import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { setLanguage, persistSetting } from '../../store/slices/settingsSlice';
import { LANGUAGES } from '../../lib/i18n';

export function LanguageSection() {
  const dispatch = useAppDispatch();
  const { language } = useAppSelector((s) => s.settings);

  return (
    <div>
      <div className="section-title">Bahasa</div>
      <div className="settings-row">
        <span>Bahasa Aplikasi</span>
        <select
          value={language}
          onChange={(e) => {
            dispatch(setLanguage(e.target.value));
            dispatch(persistSetting({ key: 'language', value: e.target.value }));
          }}
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
