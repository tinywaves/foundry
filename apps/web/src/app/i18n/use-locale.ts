import { useEffect, useState } from 'react';
import { language } from '@foundry/contracts';
import { useSetting } from '../data/settings';
import { matchLanguage } from './utils/match-language';

function browserLanguage() {
  // eslint-disable-next-line n/no-unsupported-features/node-builtins -- This hook runs only in a browser or Electron renderer.
  const { languages, language: primary } = navigator;
  return matchLanguage(languages.length > 0 ? languages : [primary]);
}

export function useLocale() {
  const preference = useSetting(language);
  const [system, setSystem] = useState(browserLanguage);
  useEffect(() => {
    if (preference !== 'system') {
      return;
    }
    const getLanguages = (globalThis as Window & typeof globalThis).foundryDesktop?.getPreferredLanguages;
    let revision = 0;
    async function refresh() {
      const current = ++revision;
      let locale = browserLanguage();
      if (getLanguages) {
        try {
          const languages = await getLanguages();
          if (languages.length > 0) {
            locale = matchLanguage(languages);
          }
        } catch {
          // Keep the renderer preference if the native bridge is unavailable.
        }
      }
      if (current === revision) {
        setSystem(locale);
      }
    }
    void refresh();
    addEventListener('languagechange', refresh);
    if (getLanguages) {
      addEventListener('focus', refresh);
    }
    return () => {
      revision++;
      removeEventListener('languagechange', refresh);
      removeEventListener('focus', refresh);
    };
  }, [preference]);
  return preference === 'system' ? system : preference;
}
