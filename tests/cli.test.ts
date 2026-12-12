import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';
import { settingKey } from '../packages/contracts/src';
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
  expect(await cli('settings', '--schema')).toMatchObject({ oneOf: expect.any(Array) });
  expect(await cli('--llms')).toHaveProperty('commands');
  await expect(cli('settings', 'set', '--json')).rejects.toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_COMMAND') });
  expect(readdirSync(options.root)).toEqual([]);
  await expect(cli('ping', '--json')).rejects.toMatchObject({ code: 1, stdout: expect.stringContaining('PING_FAILED') });
  expect(await cli('settings', 'set', colorTheme, 'dark', '--json')).toMatchObject({ data: { key: colorTheme, value: 'dark' } });
  expect(await cli('settings', 'get', colorTheme, '--json')).toMatchObject({ data: { key: colorTheme, value: 'dark' } });
  const list = await cli('settings', 'list', '--json');
  expect(list).toHaveProperty('data.length', settingKey.options.length);
  await expect(cli('settings', 'set', colorTheme, 'invalid', '--json')).rejects.toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_SETTING') });
  expect(await cli('settings', 'reset', colorTheme, '--json')).toMatchObject({ data: { value: 'system', updatedAt: null } });
  expect(readdirSync(options.runtime)).toEqual([]);
  const logs = readFileSync(path.join(options.logs, 'server.log'), 'utf8');
  expect(logs).toContain('settings.changed');
  expect(logs).not.toContain('dark');
}, 20_000);
