import astryxHans from '@astryxdesign/core/locales/zh-CN.generated.js';
import astryxHant from '@astryxdesign/core/locales/zh-TW.generated.js';
import astryxJa from '@astryxdesign/core/locales/ja-JP.generated.js';
import astryxKo from '@astryxdesign/core/locales/ko-KR.generated.js';
import type { Locale } from '../types';

// Astryx includes English as its built-in fallback.
export const astryxMessages = {
  'zh-Hans': astryxHans,
  'zh-Hant': astryxHant,
  'ja': astryxJa,
  'ko': astryxKo,
} satisfies Record<Exclude<Locale, 'en'>, Record<string, string>>;
