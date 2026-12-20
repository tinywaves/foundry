import { Buffer } from 'node:buffer';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { createServer as createHttpServer } from 'node:http';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { text } from 'node:stream/consumers';
import { createServer } from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { promisify } from 'node:util';
import { expect, it, vi } from 'vitest';
import type { TestContext } from 'vitest';
import {
  inAppDuration,
  interfaceFont,
  language,
  monospaceFont,
  settingKey,
  sitesModel,
  systemProxy,
  timeFormat,
  timeZone,
  toggleSidebarShortcut,
} from '../packages/contracts/src';
import { openTestApp, temporaryDatabase } from './fixture';
import { serverLogFile } from '../packages/core/src';
import * as opener from '../packages/core/src/infra/open-path';
import { ensureServer, serverURL } from '../packages/runtime/src';

const execute = promisify(execFile);
const cliTimeout = 20_000;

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

async function openCli({ onTestFinished, signal }: TestContext) {
  const { options, dispose } = temporaryDatabase();
  onTestFinished(dispose);
  const port = await reservePort();
  const env = { ...process.env, HOME: options.root, FOUNDRY_HOME: options.root, FOUNDRY_PORT: port };
  const run = (...args: string[]) => execute(process.execPath, ['--import', 'tsx', 'apps/cli/src/dev.ts', ...args], { env, signal });
  async function cli(...args: string[]) {
    const result = await run(...args);
    return JSON.parse(result.stdout) as unknown;
  }
  return { options, port, run, cli };
}

it('discovers commands offline and reports an unavailable server', async (context) => {
  const { options, run, cli } = await openCli(context);
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  for (const flag of ['--version', '-v']) {
    const { stdout } = await run(flag);
    expect(stdout.trim()).toBe(pkg.version);
  }
  const schema = await cli('settings', '--schema');
  const manifest = await cli('--llms');
  expect(language).toBe('workspace.language-region.language.language');
  expect(timeZone).toBe('workspace.language-region.region.time-zone');
  expect(timeFormat).toBe('workspace.language-region.region.time-format');
  expect(systemProxy).toBe('workspace.advanced.network.use-system-proxy');
  for (const { key, choices, defaultValue } of [
    { key: systemProxy, choices: ['on', 'off'], defaultValue: 'off' },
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
  expect(manifest).toMatchObject({
    commands: expect.arrayContaining(['settings fonts', 'server info', 'open data-directory', 'open server-log']),
    logUsage: expect.stringContaining('UTC'),
  });
  expect(manifest).toMatchObject({ commands: expect.not.arrayContaining(['server logs']) });
  expect(manifest).toMatchObject({
    commands: expect.arrayContaining(['providers enable <id>', 'providers disable <id>', 'providers delete <id> --confirm']),
    providerUsage: expect.stringContaining('inUse'),
  });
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
  const modelValue = expect.objectContaining({ pattern: expect.any(String), default: 'none' });
  expect(manifest).toMatchObject({ settings: { [sitesModel]: { source: 'provider-models', defaultValue: 'none' } } });
  expect(schema).toMatchObject({ oneOf: expect.arrayContaining([
    expect.objectContaining({ properties: {
      key: { const: sitesModel },
      value: modelValue,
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
  await expect(cli('ping', '--json')).rejects.toMatchObject({ code: 1, stdout: expect.stringContaining('PING_FAILED') });
  await expect(cli('server', 'info', '--json')).rejects.toMatchObject({ code: 1, stdout: expect.stringContaining('SERVER_INFO_FAILED') });
  await expect(cli('server', 'logs', '--json')).rejects.toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_COMMAND') });
  await expect(cli('open', 'server-log', '--json')).rejects.toMatchObject({ code: 1, stdout: expect.stringContaining('OPEN_FAILED') });
  await expect(cli('open', '../other', '--json')).rejects.toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_TARGET') });
  expect(readdirSync(options.root)).toEqual([]);
}, cliTimeout);

it('opens the current UTC log on the running server through the same route as Web', async (context) => {
  const { cli, run, port } = await openCli(context);
  const { app, options, close } = await openTestApp();
  const launch = vi.spyOn(opener, 'openPath').mockResolvedValue();
  const server = createHttpServer(async (req, res) => {
    const response = await app.request(req.url ?? '/', {
      method: req.method,
      headers: { 'Content-Type': req.headers['content-type'] ?? '' },
      body: req.method === 'POST' ? await text(req) : undefined,
    });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  });
  context.onTestFinished(() => {
    server.close();
    close();
    launch.mockRestore();
    vi.useRealTimers();
  });
  server.listen(Number(port), '127.0.0.1');
  await once(server, 'listening');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-05-06T23:59:59Z'));
  expect(await cli('open', 'server-log', '--json')).toEqual({ data: { opened: 'server-log' } });
  expect(launch).toHaveBeenLastCalledWith(path.join(options.logs, 'server-2026-05-06.log'), 'file');
  vi.setSystemTime(new Date('2026-05-07T00:00:00Z'));
  await run('open', 'server-log');
  const file = path.join(options.logs, 'server-2026-05-07.log');
  expect(launch).toHaveBeenLastCalledWith(file, 'file');
  expect(readFileSync(file, 'utf8')).toBe('');
}, cliTimeout);

it('inspects the running server even when the CLI has a different home', async (context) => {
  const { cli, options, port } = await openCli(context);
  const server = temporaryDatabase();
  const url = serverURL(port);
  vi.stubEnv('HOME', server.options.root);
  vi.stubEnv('FOUNDRY_HOME', server.options.root);
  try {
    const child = await ensureServer(url, new URL('../apps/server/src/dev.ts', import.meta.url));
    try {
      expect(await cli('server', 'info', '--json')).toEqual({
        data: { url, dataDirectory: server.options.root },
      });
      expect(readdirSync(options.root)).toEqual([]);
    } finally {
      if (child?.connected) {
        child.disconnect();
        await once(child, 'exit');
      }
    }
  } finally {
    vi.unstubAllEnvs();
    server.dispose();
  }
}, cliTimeout);

it('persists and resets the color theme across temporary server processes without logging its value', async (context) => {
  const { options, cli } = await openCli(context);
  const colorTheme = 'workspace.appearance.default.color-theme';
  expect(await cli('settings', 'set', colorTheme, 'dark', '--json')).toMatchObject({ data: { key: colorTheme, value: 'dark' } });
  expect(await cli('settings', 'get', colorTheme, '--json')).toMatchObject({ data: { key: colorTheme, value: 'dark' } });
  await expect(cli('settings', 'set', colorTheme, 'invalid', '--json')).rejects.toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_SETTING') });
  expect(await cli('settings', 'reset', colorTheme, '--json')).toMatchObject({ data: { value: 'system', updatedAt: null } });
  expect(readdirSync(options.runtime)).toEqual([]);
  const logs = readFileSync(serverLogFile(options.logs), 'utf8');
  expect(logs).toContain('settings.changed');
  expect(logs).not.toContain('dark');
}, cliTimeout);

it('includes the saved API key only in provider detail output in both CLI formats', async (context) => {
  const { options, cli, run } = await openCli(context);
  const file = path.join(options.root, 'provider.json');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h8v8H0z"/></svg>';
  const icon = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  writeFileSync(file, JSON.stringify({
    name: 'Gateway',
    protocol: 'openai-chat',
    baseUrl: 'http://localhost:11434/v1',
    icon,
    apiKey: 'sensitive-key',
  }));
  const created = await cli('providers', 'add', '--file', file, '--json') as { data: { id: string } };
  const { id } = created.data;
  expect(JSON.stringify(created)).not.toContain('sensitive-key');
  const detail = { ...created.data, apiKey: 'sensitive-key' };
  expect(await cli('providers', 'get', id, '--json')).toEqual({ data: detail });
  const { stdout } = await run('providers', 'get', id);
  expect(JSON.parse(stdout)).toEqual(detail);
  const list = [{ id, name: 'Gateway', inUse: false }];
  expect(await cli('providers', 'list', '--json')).toEqual({ data: list });
  const plainList = await run('providers', 'list');
  expect(JSON.parse(plainList.stdout)).toEqual(list);
  writeFileSync(file, JSON.stringify({ protocol: 'openai-responses' }));
  const edited = await cli('providers', 'edit', id, '--file', file, '--json');
  expect(edited).toMatchObject({
    data: { name: 'Gateway', protocol: 'openai-responses', hasApiKey: true, icon },
  });
  expect(edited).not.toHaveProperty('data.apiKey');
  expect(readFileSync(serverLogFile(options.logs), 'utf8')).not.toContain('sensitive-key');
  await expect(cli('providers', 'get', 'unknown', '--json')).rejects.toMatchObject({
    code: 1,
    stdout: expect.stringContaining('INVALID_PROVIDER_ID'),
  });
}, cliTimeout);

it('enables and disables providers and requires confirmation before deletion', async (context) => {
  const { cli, options } = await openCli(context);
  const file = path.join(options.root, 'provider.json');
  writeFileSync(file, JSON.stringify({ name: 'Local', protocol: 'ollama', baseUrl: 'http://localhost:11434', apiKey: 'secret' }));
  const { data: { id } } = await cli('providers', 'add', '--file', file, '--json') as { data: { id: string } };
  expect(await cli('providers', 'disable', id, '--json')).toEqual({ data: { id, enabled: false } });
  expect(await cli('providers', 'enable', id, '--json')).toEqual({ data: { id, enabled: true } });
  await expect(cli('providers', 'delete', id, '--json')).rejects.toMatchObject({
    code: 1,
    stdout: expect.stringContaining('CONFIRMATION_REQUIRED'),
  });
  expect(await cli('providers', 'get', id, '--json')).toMatchObject({ data: { enabled: true, apiKey: 'secret' } });
  expect(await cli('providers', 'delete', id, '--confirm', '--json')).toEqual({ data: { id } });
  expect(await cli('providers', 'list', '--json')).toEqual({ data: [] });
  await expect(cli('providers', 'enable', id, '--json')).rejects.toMatchObject({
    code: 1,
    stdout: expect.stringContaining('PROVIDER_NOT_FOUND'),
  });
}, cliTimeout);

it('persists and resets the notification duration', async (context) => {
  const { cli } = await openCli(context);
  expect(await cli('settings', 'set', inAppDuration, '5', '--json')).toMatchObject({ data: { value: '5' } });
  expect(await cli('settings', 'get', inAppDuration, '--json')).toMatchObject({ data: { value: '5' } });
  expect(await cli('settings', 'reset', inAppDuration, '--json')).toMatchObject({ data: { value: '3', updatedAt: null } });
}, cliTimeout);

it('validates, persists and resets the system proxy switch', async (context) => {
  const { cli } = await openCli(context);
  await expect(cli('settings', 'set', systemProxy, 'true', '--json'))
    .rejects
    .toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_SETTING') });
  await cli('settings', 'set', systemProxy, 'on', '--json');
  expect(await cli('settings', 'get', systemProxy, '--json')).toMatchObject({ data: { value: 'on' } });
  expect(await cli('settings', 'reset', systemProxy, '--json')).toMatchObject({ data: { value: 'off', updatedAt: null } });
}, cliTimeout);

it('validates, persists and resets the interface language', async (context) => {
  const { cli } = await openCli(context);
  await expect(cli('settings', 'set', language, 'fr', '--json'))
    .rejects
    .toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_SETTING') });
  await cli('settings', 'set', language, 'zh-Hant', '--json');
  expect(await cli('settings', 'get', language, '--json')).toMatchObject({ data: { value: 'zh-Hant' } });
  expect(await cli('settings', 'reset', language, '--json')).toMatchObject({ data: { value: 'system', updatedAt: null } });
}, cliTimeout);

it('lists the saved time zone and format after rejecting an invalid zone', async (context) => {
  const { cli } = await openCli(context);
  await cli('settings', 'set', timeZone, 'Asia/Singapore', '--json');
  await cli('settings', 'set', timeFormat, 'DD/MM/YYYY HH:mm:ss', '--json');
  await expect(cli('settings', 'set', timeZone, 'Europe/London', '--json'))
    .rejects
    .toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_SETTING') });
  const list = await cli('settings', 'list', '--json');
  expect(list).toHaveProperty('data.length', settingKey.options.length);
  expect(list).toMatchObject({ data: expect.arrayContaining([
    expect.objectContaining({ key: timeZone, value: 'Asia/Singapore' }),
    expect.objectContaining({ key: timeFormat, value: 'DD/MM/YYYY HH:mm:ss' }),
  ]) });
}, cliTimeout);

it('validates and persists the sidebar shortcut', async (context) => {
  const { cli } = await openCli(context);
  await expect(cli('settings', 'set', toggleSidebarShortcut, 'b', '--json'))
    .rejects
    .toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_SETTING') });
  await cli('settings', 'set', toggleSidebarShortcut, 'mod+shift+b', '--json');
  expect(await cli('settings', 'get', toggleSidebarShortcut, '--json')).toMatchObject({ data: { value: 'mod+shift+b' } });
}, cliTimeout);

it('lists fonts and rejects an unavailable font', async (context) => {
  const { cli } = await openCli(context);
  const fonts = await cli('settings', 'fonts', '--json');
  expect(fonts).toMatchObject({ data: expect.any(Array) });
  await expect(cli('settings', 'set', monospaceFont, 'Missing Foundry Test Font', '--json'))
    .rejects
    .toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_SETTING') });
}, cliTimeout);

it('sets and clears the Sites model through the settings commands', async (context) => {
  const { cli, options } = await openCli(context);
  const file = path.join(options.root, 'provider.json');
  writeFileSync(file, JSON.stringify({
    name: 'Local',
    protocol: 'ollama',
    baseUrl: 'http://localhost:11434',
    models: [{ modelId: 'local:latest' }],
  }));
  const { data: { id } } = await cli('providers', 'add', '--file', file, '--json') as { data: { id: string } };
  const value = `${id}:local:latest`;
  await expect(cli('settings', 'set', sitesModel, 'local:latest', '--json'))
    .rejects
    .toMatchObject({ code: 1, stdout: expect.stringContaining('INVALID_SETTING') });
  expect(await cli('settings', 'set', sitesModel, value, '--json')).toMatchObject({ data: { value } });
  expect(await cli('settings', 'get', sitesModel, '--json')).toMatchObject({ data: { value } });
  expect(await cli('providers', 'list', '--json')).toEqual({ data: [{ id, name: 'Local', inUse: true }] });
  writeFileSync(file, JSON.stringify({ enabled: false }));
  for (const args of [['disable', id], ['edit', id, '--file', file], ['delete', id, '--confirm']]) {
    await expect(cli('providers', ...args, '--json')).rejects.toMatchObject({
      code: 1,
      stdout: expect.stringContaining('PROVIDER_IN_USE'),
    });
  }
  expect(await cli('settings', 'reset', sitesModel, '--json')).toMatchObject({ data: { value: 'none', updatedAt: null } });
  expect(await cli('providers', 'disable', id, '--json')).toEqual({ data: { id, enabled: false } });
}, cliTimeout);
