import { createInstance } from 'i18next';
import { resources } from './locales';
import type { Locale } from './types';

export function createI18n(locale: Locale) {
  const i18n = createInstance();
  void i18n.init({
    lng: locale,
    fallbackLng: 'en',
    resources,
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return i18n;
}
