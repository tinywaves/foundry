import type { Locale, Messages } from '../types';
import { en } from './en';
import { zhHans } from './zh-hans';
import { zhHant } from './zh-hant';
import { ja } from './ja';
import { ko } from './ko';

export const resources = {
  'en': { translation: en },
  'zh-Hans': { translation: zhHans },
  'zh-Hant': { translation: zhHant },
  'ja': { translation: ja },
  'ko': { translation: ko },
} satisfies Record<Locale, { translation: Messages }>;
