import { expect, it } from 'vitest';
import { isNewerVersion, releaseInfo } from '../scripts/release-info';

it('keeps prereleases off latest and selects the matching notes', () => {
  expect(releaseInfo('v12.0.0').channel).toBe('latest');
  for (const channel of ['alpha', 'beta', 'rc']) {
    const version = `12.0.0-${channel}.2`;
    expect(releaseInfo(`v${version}`)).toEqual({
      base: '12.0.0',
      channel,
      version,
      notes: `releases/v${version}.md`,
    });
  }
});

it('rejects malformed release tags', () => {
  for (const tag of ['12.0.0', 'v1', 'v01.0.0', 'v1.0.0-beta', 'v1.0.0-preview.1', 'v1.0.0/other']) {
    expect(() => releaseInfo(tag)).toThrow('Invalid release tag');
  }
});

it('compares numeric versions and promotes prereleases to stable', () => {
  expect(isNewerVersion('12.0.0-beta.10', '12.0.0-beta.9')).toBe(true);
  expect(isNewerVersion('12.0.0', '12.0.0-rc.1')).toBe(true);
  expect(isNewerVersion('12.0.0-beta.1', '12.0.0')).toBe(false);
  expect(isNewerVersion('11.9.0', '11.10.0')).toBe(false);
  expect(isNewerVersion('12.0.0', '12.0.0')).toBe(false);
});
