import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';

export const resources = { en: { translation: en } } as const;
export const SUPPORTED_LANGUAGES = ['en'] as const;

export function pickLanguage(deviceTags: readonly string[]): (typeof SUPPORTED_LANGUAGES)[number] {
  for (const tag of deviceTags) {
    const base = tag.split('-')[0];
    const match = SUPPORTED_LANGUAGES.find((l) => l === base);
    if (match) return match;
  }
  return 'en';
}

export const i18next = createInstance();
let initialised = false;

export function initI18n(): typeof i18next {
  if (initialised) return i18next;
  initialised = true;
  void i18next.use(initReactI18next).init({
    resources,
    lng: pickLanguage(getLocales().map((l) => l.languageTag)),
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    returnNull: false,
  });
  return i18next;
}
