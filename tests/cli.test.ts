import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';
import {
  inAppDuration,
  interfaceFont,
  language,
  monospaceFont,
  settingKey,
  timeFormat,
  timeZone,
  toggleSidebarShortcut,
} from '../packages/contracts/src';
import { temporaryDatabase } from './fixture';

const execute = promisify(execFile);

async function reservePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  server.close();
  await once(server, 'close');
  if (!address || typeof address === 'string') {
    throw new Error('Missing test port');
  }
  return String(address.port);
}

it('discovers commands offline and persists CLI changes across temporary server processes', async ({ onTestFinished }) => {
  const { options, dispose } = temporaryDatabase();
  onTestFinished(dispose);
  const port = await reservePort();
  const colorTheme = 'workspace.appearance.default.color-theme';
  const env = { ...process.env, HOME: options.root, FOUNDRY_HOME: options.root, FOUNDRY_PORT: port };
  async function cli(...args: string[]) {
    const result = await execute(process.execPath, ['--import', 'tsx', 'apps/cli/src/dev.ts', ...args], { env });
    return JSON.parse(result.stdout) as unknown;
  }

  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  for (const flag of ['--version', '-v']) {
    const { stdout } = await execute(
      process.execPath,
      ['--import', 'tsx', 'apps/cli/src/dev.ts', flag],
      { env },
    );
    expect(stdout.trim()).toBe(pkg.version);
  }
  const schema = await cli('settings', '--schema');
  const manifest = await cli('--llms');
  expect(language).toBe('workspace.language-region.language.language');
  expect(timeZone).toBe('workspace.language-region.region.time-zone');
  expect(timeFormat).toBe('workspace.language-region.region.time-format');
  for (const { key, choices, defaultValue } of [
    { key: language, choices: ['system', 'zh-Hans', 'zh-Hant', 'en', 'ja', 'ko'], defaultValue: 'system' },
    {
      key: timeZone,
      choices: [
        'system',
        'America/Los_Angeles',
        'America/New_York',
        'Asia/Shanghai',
        'Asia/Singapore',
        'Asia/Taipei',
        'Asia/Tokyo',
        'UTC',
      ],
      defaultValue: 'system',
    },
    {
      key: timeFormat,
      choices: [
        'YYYY-MM-DD HH:mm:ss',
        'YYYY-MM-DD',
        'YYYY/MM/DD HH:mm:ss',
        'DD/MM/YYYY HH:mm:ss',
        'MM/DD/YYYY hh:mm:ss A',
        'HH:mm:ss',
      ],
      defaultValue: 'YYYY-MM-DD HH:mm:ss',
    },
  ]) {
    expect(manifest).toMatchObject({ settings: { [key]: { choices, defaultValue } } });
    expect(schema).toMatchObject({ oneOf: expect.arrayContaining([
      expect.objectContaining({ properties: {
        key: { const: key },
        value: { type: 'string', enum: choices, default: defaultValue },
      } }),
    ]) });
  }
  expect(manifest).toMatchObject({ commands: expect.arrayContaining(['settings fonts']) });
  expect(manifest).toMatchObject({
    settings: { [toggleSidebarShortcut]: { defaultValue: 'mod+b', pattern: expect.any(String) } },
  });
  const shortcut = expect.objectContaining({ pattern: expect.any(String), default: 'mod+b' });
  expect(schema).toMatchObject({ oneOf: expect.arrayContaining([
    expect.objectContaining({ properties: {
      key: { const: toggleSidebarShortcut },
      value: shortcut,
    } }),
  ]) });
  const durations = ['3', '5', '10', 'manual'];
  expect(manifest).toMatchObject({ settings: { [inAppDuration]: { choices: durations, defaultValue: '3' } } });
  expect(schema).toMatchObject({ oneOf: expect.arrayContaining([
    expect.objectContaining({ properties: {
      key: { const: inAppDuration },
      value: { type: 'string', enum: durations, default: '3' },
    } }),
  ]) });
  for (const key of [interfaceFont, monospaceFont]) {
    expect(manifest).toMatchObject({ settings: { [key]: { source: 'fonts', defaultValue: 'system' } } });
    const value = expect.objectContaining({ type: 'string', default: 'system' });
    const option = expect.objectContaining({ properties: { key: { const: key }, value } });
    expect(schema).toMatchObject({ oneOf: expect.arrayContaining([option]) });
  }
  await expect(cli('settings', 'set', '--json')).rejects.toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_COMMAND') });
  expect(readdirSync(options.root)).toEqual([]);
  await expect(cli('ping', '--json')).rejects.toMatchObject({ code: 1, stdout: expect.stringContaining('PING_FAILED') });
  expect(await cli('settings', 'set', colorTheme, 'dark', '--json')).toMatchObject({ data: { key: colorTheme, value: 'dark' } });
  expect(await cli('settings', 'get', colorTheme, '--json')).toMatchObject({ data: { key: colorTheme, value: 'dark' } });
  expect(await cli('settings', 'set', inAppDuration, '5', '--json')).toMatchObject({ data: { value: '5' } });
  expect(await cli('settings', 'get', inAppDuration, '--json')).toMatchObject({ data: { value: '5' } });
  expect(await cli('settings', 'reset', inAppDuration, '--json')).toMatchObject({ data: { value: '3', updatedAt: null } });
  await expect(cli('settings', 'set', language, 'fr', '--json'))
    .rejects
    .toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_SETTING') });
  await cli('settings', 'set', language, 'zh-Hant', '--json');
  expect(await cli('settings', 'get', language, '--json')).toMatchObject({ data: { value: 'zh-Hant' } });
  expect(await cli('settings', 'reset', language, '--json')).toMatchObject({ data: { value: 'system', updatedAt: null } });
  await cli('settings', 'set', timeZone, 'Asia/Singapore', '--json');
  await cli('settings', 'set', timeFormat, 'DD/MM/YYYY HH:mm:ss', '--json');
  await expect(cli('settings', 'set', timeZone, 'Europe/London', '--json'))
    .rejects
    .toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_SETTING') });
  await expect(cli('settings', 'set', toggleSidebarShortcut, 'b', '--json'))
    .rejects
    .toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_SETTING') });
  await cli('settings', 'set', toggleSidebarShortcut, 'mod+shift+b', '--json');
  expect(await cli('settings', 'get', toggleSidebarShortcut, '--json')).toMatchObject({ data: { value: 'mod+shift+b' } });
  const fonts = await cli('settings', 'fonts', '--json');
  expect(fonts).toMatchObject({ data: expect.any(Array) });
  await expect(cli('settings', 'set', monospaceFont, 'Missing Foundry Test Font', '--json'))
    .rejects
    .toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_SETTING') });
  const list = await cli('settings', 'list', '--json');
  expect(list).toHaveProperty('data.length', settingKey.options.length);
  expect(list).toMatchObject({ data: expect.arrayContaining([
    expect.objectContaining({ key: timeZone, value: 'Asia/Singapore' }),
    expect.objectContaining({ key: timeFormat, value: 'DD/MM/YYYY HH:mm:ss' }),
  ]) });
  await expect(cli('settings', 'set', colorTheme, 'invalid', '--json')).rejects.toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_SETTING') });
  expect(await cli('settings', 'reset', colorTheme, '--json')).toMatchObject({ data: { value: 'system', updatedAt: null } });
  expect(readdirSync(options.runtime)).toEqual([]);
  const logs = readFileSync(path.join(options.logs, 'server.log'), 'utf8');
  expect(logs).toContain('settings.changed');
  expect(logs).not.toContain('dark');
}, 20_000);
