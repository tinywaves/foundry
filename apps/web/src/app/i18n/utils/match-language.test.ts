import { expect, it } from 'vitest';
import { matchLanguage } from './match-language';

it.each([
  ['zh', 'zh-Hans'],
  ['zh-CN', 'zh-Hans'],
  ['zh-SG', 'zh-Hans'],
  ['zh-TW', 'zh-Hant'],
  ['zh-HK', 'zh-Hant'],
  ['zh-MO', 'zh-Hant'],
  ['zh-hant-CN', 'zh-Hant'],
  ['zh_Hans_TW', 'zh-Hans'],
  ['ja-JP', 'ja'],
  ['ko-KR', 'ko'],
  ['en-GB', 'en'],
])('matches %s to %s before trying later preferences', (tag, expected) => {
  expect(matchLanguage([tag, 'ko', 'ja'])).toBe(expected);
});

it('skips invalid and unsupported languages before falling back to English', () => {
  expect(matchLanguage(['fr-FR', 'invalid!', 'ja', 'en'])).toBe('ja');
  expect(matchLanguage(['fr', 'de-AT'])).toBe('en');
  expect(matchLanguage([])).toBe('en');
});
