import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import id from './locales/id.json';
import ja from './locales/ja.json';
import ru from './locales/ru.json';
import de from './locales/de.json';
import fr from './locales/fr.json';
import it from './locales/it.json';
import ar from './locales/ar.json';
import tr from './locales/tr.json';
import tl from './locales/tl.json';
import th from './locales/th.json';
import vi from './locales/vi.json';
import pt from './locales/pt.json';
import es from './locales/es.json';
import sw from './locales/sw.json';
import ur from './locales/ur.json';
import hi from './locales/hi.json';

/** All supported UI languages. RTL ones: ar, ur. */
export const LANGUAGES: { code: string; label: string }[] = [
  { code: 'id', label: 'Bahasa Indonesia' },
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'ru', label: 'Русский' },
  { code: 'de', label: 'Deutsch' },
  { code: 'fr', label: 'Français' },
  { code: 'it', label: 'Italiano' },
  { code: 'ar', label: 'العربية' },
  { code: 'tr', label: 'Türkçe' },
  { code: 'tl', label: 'Tagalog' },
  { code: 'th', label: 'ไทย' },
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'pt', label: 'Português' },
  { code: 'es', label: 'Español' },
  { code: 'sw', label: 'Kiswahili' },
  { code: 'ur', label: 'اردو' },
  { code: 'hi', label: 'हिन्दी' },
];

export const RTL_LANGUAGES = new Set(['ar', 'ur']);

export const resources = {
  en: { translation: en },
  id: { translation: id },
  ja: { translation: ja },
  ru: { translation: ru },
  de: { translation: de },
  fr: { translation: fr },
  it: { translation: it },
  ar: { translation: ar },
  tr: { translation: tr },
  tl: { translation: tl },
  th: { translation: th },
  vi: { translation: vi },
  pt: { translation: pt },
  es: { translation: es },
  sw: { translation: sw },
  ur: { translation: ur },
  hi: { translation: hi },
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: 'id',
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    // Sparse override: keys missing in a locale fall back to English.
    returnNull: false,
  });

export default i18n;
