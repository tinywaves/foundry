import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { afterEach, expect, it, onTestFinished, vi } from 'vitest';
import { createApp } from '../apps/server/src/app';
import { createLogger } from '../apps/server/src/logger';
import { createClient } from '../packages/client/src';
import { filePickerPath, openPath, providerInput, providersPath, serverPath, systemProxy } from '../packages/contracts/src';
import { createCore, serverLogFile, ServiceError } from '../packages/core/src';
import * as opener from '../packages/core/src/infra/open-path';
import * as picker from '../packages/core/src/infra/pick-path';
import * as settings from '../packages/core/src/infra/proxy-settings';
import { temporaryDatabase } from './fixture';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

async function loggedApp() {
  const { options, dispose } = temporaryDatabase();
  onTestFinished(dispose);
  const logger = createLogger(options.logs);
  const core = await createCore({ ...options, logger });
  onTestFinished(() => {
    core.close();
  });
  const app = createApp(core, logger);
  const read = () => readdirSync(options.logs).map((file) => readFileSync(path.join(options.logs, file), 'utf8')).join('');
  return { app, core, logger, options, read };
}

it('rotates by UTC date and opens the current day even before its first write', async () => {
  vi.stubEnv('FOUNDRY_LOG_LEVEL', 'debug');
  const { core, logger, options } = await loggedApp();
  const launch = vi.spyOn(opener, 'openPath').mockResolvedValue();
  const file = (name: string) => path.join(options.logs, name);
  const old = { service: 'foundry', level: 30, time: 1, msg: 'Server stopped' };
  writeFileSync(file('server.log'), `${JSON.stringify(old)}\n`);
  writeFileSync(file('other.log'), `${JSON.stringify(old)}\n`);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-01T07:59:59+08:00'));
  logger.info('Server ready');
  await core.open('server-log');
  expect(launch).toHaveBeenLastCalledWith(file('server-2026-12-31.log'), 'file');
  const firstDay = readFileSync(file('server-2026-12-31.log'), 'utf8');
  expect(JSON.parse(firstDay).time).toBe('2026-12-31T23:59:59.000Z');
  vi.setSystemTime(new Date('2027-01-01T08:00:00+08:00'));
  await core.open('server-log');
  expect(launch).toHaveBeenLastCalledWith(file('server-2027-01-01.log'), 'file');
  expect(readFileSync(file('server-2027-01-01.log'), 'utf8')).toBe('');
  logger.debug('Request completed');
  logger.warn('Model discovery failed');
  logger.error('Request failed');
  logger.fatal('Server failed');
  await core.open('server-log');
  expect(launch).toHaveBeenLastCalledWith(file('server-2027-01-01.log'), 'file');
  expect(readFileSync(file('server-2026-12-31.log'), 'utf8').trim().split('\n')).toHaveLength(1);
  expect(readFileSync(file('server.log'), 'utf8')).toBe(`${JSON.stringify(old)}\n`);
  const records = await core.server.logs();
  expect(records.map(({ level }) => level)).toEqual(['fatal', 'error', 'warn', 'debug', 'info', 'info']);
});

it('logs one safe warning for a failed model lookup and preserves the fallback', async () => {
  const { app, core, options, read } = await loggedApp();
  const input = providerInput.parse({
    name: 'Private name',
    protocol: 'google',
    baseUrl: 'https://example.com/private-route',
    apiKey: 'private-token',
    models: [{ modelId: 'manual' }],
  });
  const { id } = core.providers.create(input);
  const failure = new TypeError('private-token', { cause: Object.assign(new Error('private-route'), { code: 'UND_ERR_CONNECT_TIMEOUT' }) });
  vi.stubGlobal('fetch', (url: URL, init: RequestInit) => (
    url.origin === options.url ? app.request(url.href, init) : Promise.reject(failure)
  ));
  const client = createClient(options.url);
  expect(await client.providers.models(id)).toEqual({ models: input.models, remoteAvailable: false });
  expect(await client.server.logs()).toEqual([{
    time: expect.any(Number),
    level: 'warn',
    message: 'Model discovery failed',
    errorCode: 'UND_ERR_CONNECT_TIMEOUT',
    providerId: id,
    protocol: 'google',
    host: 'example.com',
    durationMs: expect.any(Number),
  }]);
  expect(read()).not.toMatch(/private|apiKey|x-goog-api-key|authorization/i);
});

it('diagnoses proxy failures without recording credentials or retrying directly', async () => {
  const { core, read } = await loggedApp();
  await core.settings.set({ key: systemProxy, value: 'on' });
  const draft = { protocol: 'google', baseUrl: 'https://example.com', apiKey: 'private-token' } as const;
  vi.spyOn(settings, 'readProxySettings')
    .mockRejectedValueOnce(new Error('private-settings'))
    .mockResolvedValueOnce({ https: 'private-proxy:invalid', bypass: [] })
    .mockResolvedValueOnce({ https: 'http://private:password@proxy.test:8080', bypass: [] });
  const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('private-error'));
  for (const errorCode of ['SYSTEM_PROXY_UNAVAILABLE', 'INVALID_PROXY', 'PROXY_ERROR']) {
    expect(await core.providers.previewModels(draft)).toEqual({ models: [], remoteAvailable: false });
    const [warning] = await core.server.logs();
    expect(warning).toMatchObject({ message: 'Model discovery failed', errorCode });
    if (errorCode === 'PROXY_ERROR') {
      expect(warning.viaProxy).toBe(true);
    }
  }
  expect(fetch).toHaveBeenCalledOnce();
  expect(read()).not.toMatch(/private|password|proxy\.test|apiKey|authorization/i);
});

it('distinguishes upstream errors, malformed data and cancellations without logging content', async () => {
  const { core, read } = await loggedApp();
  const draft = { protocol: 'google', baseUrl: 'https://example.com', apiKey: 'private-token' } as const;
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(new Response('private-body', { status: 403 }))
    .mockResolvedValueOnce(new Response('private-json'))
    .mockResolvedValueOnce(Response.json({ models: [{}] }))
    .mockResolvedValueOnce(Response.json({ models: [], nextPageToken: 'private-cursor' }))
    .mockResolvedValueOnce(Response.json({ models: [], nextPageToken: 'private-cursor' }))
    .mockRejectedValueOnce(new DOMException('private-timeout', 'TimeoutError'))
    .mockRejectedValueOnce(new DOMException('Cancelled', 'AbortError')));
  for (let i = 0; i < 5; i++) {
    expect(await core.providers.previewModels(draft)).toEqual({ models: [], remoteAvailable: false });
  }
  await core.providers.previewModels(draft, AbortSignal.abort());
  const entries = await core.server.logs();
  expect(entries.map(({ errorCode }) => errorCode)).toEqual([
    'TIMEOUT',
    'INVALID_PAGINATION_CURSOR',
    'INVALID_MODEL_LIST',
    'INVALID_JSON',
    'HTTP_ERROR',
  ]);
  expect(entries.at(-1)).toMatchObject({ status: 403, level: 'warn' });
  expect(entries[2]).toMatchObject({ status: 200, errorCode: 'INVALID_MODEL_LIST' });
  expect(read()).not.toContain('private');
});

it('logs each failed operation once and skips expected validation and cancellation', async () => {
  const { app, core, read, options } = await loggedApp();
  const failure = Object.assign(new Error('private reason'), { code: 'EACCES' });
  vi.spyOn(opener, 'openPath').mockRejectedValue(failure);
  vi.spyOn(picker, 'pickPath')
    .mockResolvedValueOnce(null)
    .mockRejectedValueOnce(failure)
    .mockRejectedValueOnce(new ServiceError('FILE_PICKER_UNAVAILABLE', 'private', 503))
    .mockResolvedValueOnce(path.join(options.root, 'private-missing-file'));
  const post = (route: string, body: object) => app.request(route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  await expect(post(openPath, { target: 'private-invalid' })).resolves.toMatchObject({ status: 400 });
  await expect(post(filePickerPath, { kind: 'file' })).resolves.toMatchObject({ status: 200 });
  await expect(post(`${openPath}?private-query`, { target: 'data-directory' })).resolves.toMatchObject({ status: 500 });
  await expect(post(filePickerPath, { kind: 'file', title: 'private title' })).resolves.toMatchObject({ status: 500 });
  await expect(post(filePickerPath, { kind: 'file' })).resolves.toMatchObject({ status: 503 });
  await expect(post(`${providersPath}/icon`, {})).resolves.toMatchObject({ status: 400 });
  vi.spyOn(core.providers, 'get').mockImplementation(() => {
    throw failure;
  });
  await expect(app.request(`${providersPath}/867cae79-176b-415c-95c0-2307cb7fdcd5`)).resolves.toMatchObject({ status: 500 });
  expect(await core.server.logs()).toMatchObject([
    { level: 'error', code: 'INTERNAL_ERROR', route: `${providersPath}/:id`, errorCode: 'EACCES' },
    { level: 'warn', code: 'INVALID_ICON', status: 400, errorCode: 'ENOENT' },
    { level: 'error', code: 'FILE_PICKER_UNAVAILABLE', status: 503 },
    { level: 'error', code: 'FILE_PICKER_FAILED', status: 500, errorCode: 'EACCES' },
    { level: 'error', code: 'OPEN_FAILED', status: 500, errorCode: 'EACCES', route: openPath, method: 'POST', durationMs: expect.any(Number) },
  ]);
  await expect(app.request(`${serverPath}/logs`)).resolves.toMatchObject({ status: 200 });
  expect(read()).not.toMatch(/private|867cae79|stack/i);
});

it('logs request templates at debug level without recording credentials, bodies or query strings', async () => {
  vi.stubEnv('FOUNDRY_LOG_LEVEL', 'debug');
  const { app, core, read } = await loggedApp();
  await app.request(`${providersPath}?key=private`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer private' },
    body: JSON.stringify({ name: 'private', protocol: 'google', apiKey: 'private', baseUrl: 'https://example.com' }),
  });
  await app.request(`${serverPath}/logs`);
  expect(await core.server.logs()).toMatchObject([
    { level: 'debug', message: 'Request completed', method: 'POST', status: 201, route: providersPath },
  ]);
  expect(read()).not.toMatch(/private|authorization|apiKey/i);
});

it('falls back to stderr without exposing raw fields when the daily file cannot be written', async () => {
  const { logger, options } = await loggedApp();
  mkdirSync(serverLogFile(options.logs));
  let written = '';
  vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
    written += String(chunk);
    return true;
  });
  logger.error({ errorCode: 'ENOENT', apiKey: 'private', err: new Error('private') }, 'Request failed');
  expect(written).toContain('Server log write failed');
  expect(written).toContain('ENOENT');
  expect(written).not.toContain('private');
});
