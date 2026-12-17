import type { LanguageMode } from '@dhzh/foundry-shared';

export type Locale = Exclude<LanguageMode, 'system'>;

export type TranslationKey
  = | 'common.clear'
    | 'common.close'
    | 'navigation.main'
    | 'navigation.account'
    | 'navigation.back'
    | 'navigation.openNavigation'
    | 'navigation.windowTitlebar'
    | 'navigation.notFound';

type TranslationTable = Record<TranslationKey, string>;

const english: TranslationTable = {
  'common.clear': 'Clear',
  'common.close': 'Close',
  'navigation.main': 'Main',
  'navigation.account': 'Account',
  'navigation.back': 'Back',
  'navigation.openNavigation': 'Open navigation',
  'navigation.windowTitlebar': 'Window titlebar',
  'navigation.notFound': 'Page not found',
};

const simplifiedChinese: TranslationTable = {
  ...english,
  'common.clear': '清空',
  'common.close': '关闭',
  'navigation.main': '主要功能',
  'navigation.account': '账户',
  'navigation.back': '返回',
  'navigation.openNavigation': '打开导航',
  'navigation.windowTitlebar': '窗口标题栏',
  'navigation.notFound': '页面未找到',
};

const traditionalChinese: TranslationTable = {
  ...simplifiedChinese,
  'common.clear': '清空',
  'common.close': '關閉',
  'navigation.main': '主要功能',
  'navigation.account': '帳戶',
  'navigation.back': '返回',
  'navigation.openNavigation': '開啟導覽',
  'navigation.windowTitlebar': '視窗標題列',
  'navigation.notFound': '找不到頁面',
};

const japanese: TranslationTable = {
  ...english,
  'common.clear': 'クリア',
  'common.close': '閉じる',
  'navigation.main': 'メイン',
  'navigation.account': 'アカウント',
  'navigation.back': '戻る',
  'navigation.openNavigation': 'ナビゲーションを開く',
  'navigation.windowTitlebar': 'ウィンドウタイトルバー',
  'navigation.notFound': 'ページが見つかりません',
};

export const translations: Record<Locale, TranslationTable> = {
  'en-US': english,
  'zh-CN': simplifiedChinese,
  'zh-TW': traditionalChinese,
  'ja-JP': japanese,
};

export function resolveLocale(language: LanguageMode): Locale {
  const supportedLocales: Locale[] = ['en-US', 'zh-CN', 'zh-TW', 'ja-JP'];
  if (supportedLocales.includes(language as Locale)) {
    return language as Locale;
  }
  const browserLanguage = new Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase();
  if (browserLanguage.startsWith('zh-tw') || browserLanguage.startsWith('zh-hk')) {
    return 'zh-TW';
  }
  if (browserLanguage.startsWith('zh')) {
    return 'zh-CN';
  }
  return browserLanguage.startsWith('ja') ? 'ja-JP' : 'en-US';
}
