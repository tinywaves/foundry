import { useLayoutEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import { astryxMessages } from './locales/astryx';
import { createI18n } from './i18next';
import { useLocale } from './use-locale';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const [i18n] = useState(() => createI18n(locale));
  useLayoutEffect(() => {
    if (i18n.language !== locale) {
      void i18n.changeLanguage(locale);
    }
    const previous = document.documentElement.lang;
    document.documentElement.lang = locale;
    return () => {
      document.documentElement.lang = previous;
    };
  }, [i18n, locale]);
  return (
    <I18nextProvider i18n={i18n}>
      <InternationalizationProvider locale={locale} messages={astryxMessages}>
        {children}
      </InternationalizationProvider>
    </I18nextProvider>
  );
}
