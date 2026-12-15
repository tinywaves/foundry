import { definitions, language } from '@foundry/contracts';
import type { Locale } from '../types';

const supported = definitions[language].choices.filter((value) => value !== 'system');

export function matchLanguage(preferences: readonly string[]): Locale {
  for (const tag of preferences) {
    let locale: Intl.Locale;
    try {
      locale = new Intl.Locale(tag.replaceAll('_', '-'));
    } catch {
      continue;
    }
    // Preserve explicit Chinese scripts and infer missing ones from the region.
    const code = locale.language === 'zh' ? `zh-${locale.maximize().script}` : locale.language;
    const match = supported.find((value) => value === code);
    if (match) {
      return match;
    }
  }
  return 'en';
}
