import { useEffect } from 'react';
import { useAppSelector } from '../store/hooks';
import { RTL_LANGUAGES } from '../lib/i18n';
import { getFont } from '../lib/fonts';

export function ThemeApplier() {
  const { theme, language, primaryColor, fontFamily, fontSize } =
    useAppSelector((s) => s.settings);

  // Apply theme (light/dark/auto)
  useEffect(() => {
    const apply = () => {
      let effective: 'light' | 'dark' = 'light';
      if (theme === 'auto') {
        effective = window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
      } else {
        effective = theme;
      }
      document.documentElement.setAttribute('data-theme', effective);
    };
    apply();

    if (theme === 'auto') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [theme]);

  // Primary color override
  useEffect(() => {
    if (primaryColor) {
      document.documentElement.style.setProperty('--primary', primaryColor);
    } else {
      document.documentElement.style.removeProperty('--primary');
    }
  }, [primaryColor]);

  // Font family
  useEffect(() => {
    const f = getFont(fontFamily);
    document.documentElement.style.setProperty('--font-sans', f.stack);
  }, [fontFamily]);

  // Font size
  useEffect(() => {
    document.documentElement.setAttribute('data-font-size', fontSize);
  }, [fontSize]);

  // Language + direction
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = RTL_LANGUAGES.has(language) ? 'rtl' : 'ltr';
  }, [language]);

  return null;
}
