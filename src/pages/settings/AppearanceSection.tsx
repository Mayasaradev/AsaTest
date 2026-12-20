import { HexColorPicker, HexColorInput } from 'react-colorful';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import {
  setTheme,
  setPrimaryColor,
  setFontFamily,
  setFontSize,
  persistSetting,
  type ThemeMode,
  type FontSize,
} from '../../store/slices/settingsSlice';
import { FONTS } from '../../lib/fonts';

const DEFAULT_PRIMARY = '#1257E3';

export function AppearanceSection() {
  const dispatch = useAppDispatch();
  const { theme, primaryColor, fontFamily, fontSize } = useAppSelector((s) => s.settings);
  const [pickerOpen, setPickerOpen] = useState(false);

  const effective = primaryColor ?? DEFAULT_PRIMARY;

  return (
    <div>
      <div className="section-title">Tampilan</div>

      <div className="settings-row">
        <span>Tema</span>
        <select
          value={theme}
          onChange={(e) => {
            const v = e.target.value as ThemeMode;
            dispatch(setTheme(v));
            dispatch(persistSetting({ key: 'theme', value: v }));
          }}
        >
          <option value="light">Terang</option>
          <option value="dark">Gelap</option>
          <option value="auto">Otomatis</option>
        </select>
      </div>

      <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Warna Utama</span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <HexColorInput
              color={effective}
              onChange={(c) => {
                dispatch(setPrimaryColor(c));
                dispatch(persistSetting({ key: 'primary_color', value: c }));
              }}
              prefixed
              style={{
                width: 90, padding: '4px 8px', borderRadius: 8,
                border: '1px solid var(--hairline-strong)',
                fontFamily: 'monospace', fontSize: 12,
                background: 'var(--surface-card)', color: 'var(--on-surface)',
              }}
            />
            <button
              style={{
                width: 32, height: 32, borderRadius: 8, border: '1px solid var(--hairline-strong)',
                background: effective, cursor: 'pointer',
              }}
              onClick={() => setPickerOpen((v) => !v)}
              aria-label="Buka color picker"
            />
            {primaryColor && (
              <button
                className="chip"
                style={{ fontSize: 11 }}
                onClick={() => {
                  dispatch(setPrimaryColor(null));
                  dispatch(persistSetting({ key: 'primary_color', value: '' }));
                }}
              >
                Reset
              </button>
            )}
          </div>
        </div>
        {pickerOpen && (
          <div style={{ marginTop: 8 }}>
            <HexColorPicker
              color={effective}
              onChange={(c) => {
                dispatch(setPrimaryColor(c));
                dispatch(persistSetting({ key: 'primary_color', value: c }));
              }}
            />
          </div>
        )}
      </div>

      <div className="settings-row">
        <span>Font</span>
        <select
          value={fontFamily}
          onChange={(e) => {
            dispatch(setFontFamily(e.target.value));
            dispatch(persistSetting({ key: 'font_family', value: e.target.value }));
          }}
        >
          {FONTS.map((f) => (
            <option key={f.id} value={f.id}>{f.label}</option>
          ))}
        </select>
      </div>

      <div className="settings-row">
        <span>Ukuran Font</span>
        <select
          value={fontSize}
          onChange={(e) => {
            const v = e.target.value as FontSize;
            dispatch(setFontSize(v));
            dispatch(persistSetting({ key: 'font_size', value: v }));
          }}
        >
          <option value="sm">Kecil</option>
          <option value="md">Sedang</option>
          <option value="lg">Besar</option>
        </select>
      </div>
    </div>
  );
}
