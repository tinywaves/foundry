import { randomUUID } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { afterEach, expect, it, onTestFinished, vi } from 'vitest';
import { createApp } from '../apps/server/src/app';
import { createWebReporter } from '../packages/logging/src/browser';
import { createLogger, logFile } from '../packages/logging/src/node';
import { createClient } from '../packages/client/src';
import { diagnosticsPath, traceHeader, requestHeader, providerInput, providersPath, systemProxy } from '../packages/contracts/src';
import { createCore } from '../packages/core/src';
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
  const logger = createLogger(options.logs, 'server');
  const core = await createCore({ ...options, log: logger.log });
  onTestFinished(() => {
    core.close();
  });
  const app = createApp(core, logger);
  const read = () => readdirSync(options.logs).map((file) => readFileSync(path.join(options.logs, file), 'utf8')).join('');
  const records = () => read().trim().split('\n').filter(Boolean).map((line) => JSON.parse(line));
  return { app, core, logger, options, read, records };
}

it('rotates structured log files at midnight UTC', () => {
  vi.stubEnv('FOUNDRY_LOG_LEVEL', 'debug');
  const { options, dispose } = temporaryDatabase();
  onTestFinished(dispose);
  const logger = createLogger(options.logs, 'server');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-01T07:59:59+08:00'));
  logger.log('server.ready');
  vi.setSystemTime(new Date('2027-01-01T08:00:00+08:00'));
  logger.log('request.started');
  logger.log('models.fallback');
  logger.log('request.failed');
  logger.log('server.failed');
  const first = readFileSync(path.join(options.logs, 'foundry-2026-12-31.log'), 'utf8');
  expect(JSON.parse(first)).toMatchObject({ time: '2026-12-31T23:59:59.000Z', level: 'info', event: 'server.ready' });
  const second = readFileSync(path.join(options.logs, 'foundry-2027-01-01.log'), 'utf8');
  expect(second.trim().split('\n').map((line) => JSON.parse(line).level)).toEqual(['debug', 'warn', 'error', 'fatal']);
});

it('logs one safe warning for a failed model lookup and preserves the fallback', async () => {
  const { app, core, options, read, records } = await loggedApp();
  const input = providerInput.parse({
    name: 'Private name',
    protocol: 'google',
    baseUrl: 'https://example.com/private-route',
    apiKey: 'private-token',
    models: [{ modelId: 'manual' }],
  });
  const { id } = await core.providers.create(input);
  const failure = new TypeError('private-token', { cause: Object.assign(new Error('private-route'), { code: 'UND_ERR_CONNECT_TIMEOUT' }) });
  vi.stubGlobal('fetch', (url: URL, init: RequestInit) => (
    url.origin === options.url ? app.request(url.href, init) : Promise.reject(failure)
  ));
  const client = createClient(options.url);
  expect(await client.providers.models(id)).toEqual({ models: input.models, remoteAvailable: false });
  expect(records().filter(({ level }) => level === 'warn')).toMatchObject([{
    time: expect.any(String),
    level: 'warn',
    event: 'models.fallback',
    errorCode: 'UND_ERR_CONNECT_TIMEOUT',
    providerId: id,
    protocol: 'google',
    host: 'example.com',
    durationMs: expect.any(Number),
  }]);
  const warning = records().find(({ event }) => event === 'models.fallback');
  expect(records().at(-1)).toMatchObject({
    event: 'request.completed',
    traceId: warning.traceId,
    requestId: warning.requestId,
    status: 200,
  });
  expect(read()).not.toMatch(/private|apiKey|x-goog-api-key|authorization/i);
});

it('diagnoses proxy failures without recording credentials or retrying directly', async () => {
  const { core, read, records } = await loggedApp();
  await core.settings.set({ key: systemProxy, value: 'on' });
  const draft = { protocol: 'google', baseUrl: 'https://example.com', apiKey: 'private-token' } as const;
  vi.spyOn(settings, 'readProxySettings')
    .mockRejectedValueOnce(new Error('private-settings'))
    .mockResolvedValueOnce({ https: 'private-proxy:invalid', bypass: [] })
    .mockResolvedValueOnce({ https: 'http://private:password@proxy.test:8080', bypass: [] });
  const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('private-error'));
  for (const errorCode of ['SYSTEM_PROXY_UNAVAILABLE', 'INVALID_PROXY', 'PROXY_ERROR']) {
    expect(await core.providers.previewModels(draft)).toEqual({ models: [], remoteAvailable: false });
    const warning = records().at(-1);
    expect(warning).toMatchObject({ event: 'models.fallback', errorCode });
    if (errorCode === 'PROXY_ERROR') {
      expect(warning.viaProxy).toBe(true);
    }
  }
  expect(fetch).toHaveBeenCalledOnce();
  expect(read()).not.toMatch(/private|password|proxy\.test|apiKey|authorization/i);
});

it('distinguishes upstream errors, malformed data and cancellations without logging content', async () => {
  const { core, read, records } = await loggedApp();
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
  const entries = records().filter(({ level }) => level === 'warn').toReversed();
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

it('logs one safe failure per operation and distinguishes validation errors', async () => {
  const { app, core, read, records } = await loggedApp();
  await expect(app.request(`${providersPath}/private-invalid`)).resolves.toMatchObject({ status: 400 });
  vi.spyOn(core.providers, 'get').mockImplementation(() => {
    throw Object.assign(new Error('private reason'), { code: 'EACCES' });
  });
  await expect(app.request(`${providersPath}/867cae79-176b-415c-95c0-2307cb7fdcd5`)).resolves.toMatchObject({ status: 500 });
  expect(records().filter(({ event }) => event.startsWith('request.'))).toMatchObject([
    { level: 'warn', code: 'INVALID_PROVIDER_ID', status: 400 },
    { level: 'error', code: 'INTERNAL_ERROR', route: `${providersPath}/:id`, errorCode: 'EACCES', status: 500, durationMs: expect.any(Number) },
  ]);
  expect(read()).not.toMatch(/private|867cae79|stack/i);
});

it('logs request templates at debug level without recording credentials, bodies or query strings', async () => {
  vi.stubEnv('FOUNDRY_LOG_LEVEL', 'debug');
  const { app, read, records } = await loggedApp();
  await app.request(`${providersPath}?key=private`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer private' },
    body: JSON.stringify({ name: 'private', protocol: 'google', apiKey: 'private', baseUrl: 'https://example.com' }),
  });
  expect(records().filter(({ event }) => event.startsWith('request.'))).toMatchObject([
    { level: 'debug', event: 'request.started', route: providersPath },
    { level: 'info', event: 'request.completed', method: 'POST', status: 201, route: providersPath },
  ]);
  expect(read()).not.toMatch(/private|authorization|apiKey/i);
});

it('falls back to stderr without exposing raw fields when the daily file cannot be written', async () => {
  const { logger, options } = await loggedApp();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2040-01-01T00:00:00Z'));
  mkdirSync(logFile(options.logs));
  let written = '';
  vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
    written += String(chunk);
    return true;
  });
  const fields = { errorCode: 'ENOENT', apiKey: 'private', err: new Error('private') } as const;
  logger.log('request.failed', fields);
  expect(written).toContain('Foundry log write failed');
  expect(written).toContain('ENOENT');
  expect(written).not.toContain('private');
});

it('isolates concurrent traces and replaces untrusted IDs without recording raw input', async () => {
  const { app, read, records } = await loggedApp();
  const pending = Promise.withResolvers<Response>();
  vi.stubGlobal('fetch', vi.fn().mockReturnValueOnce(pending.promise).mockResolvedValueOnce(Response.json({ data: [] })));
  const preview = (trace: string) => app.request(`${providersPath}/models`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', [traceHeader]: trace },
    body: JSON.stringify({ protocol: 'openai-chat', baseUrl: 'https://example.com/private' }),
  });
  const trace = randomUUID();
  const first = preview(trace);
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
  const second = await preview('private-id');
  pending.resolve(new Response(null, { status: 502 }));
  const result = await first;
  expect(result.headers.get(traceHeader)).toBe(trace);
  expect(second.headers.get(traceHeader)).not.toBe(trace);
  expect(second.headers.get(requestHeader)).not.toBe(result.headers.get(requestHeader));
  for (const [response, event] of [[result, 'models.fallback'], [second, 'models.completed']] as const) {
    const entries = records().filter((entry) => entry.traceId === response.headers.get(traceHeader));
    expect(entries.map((entry) => entry.event)).toEqual(['models.started', event, 'request.completed']);
    expect(entries.every((entry) => entry.requestId === response.headers.get(requestHeader))).toBe(true);
  }
  expect(read()).not.toContain('private');
});

it('accepts only bounded same-origin Web diagnostics and never logs the report request itself', async () => {
  const { app, read, records, options } = await loggedApp();
  const report = (data: unknown, origin = options.url) => app.request(new URL(diagnosticsPath, options.url).href, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', origin },
    body: JSON.stringify(data),
  });
  const entry = { event: 'web.error', traceId: randomUUID(), errorType: 'TypeError' };
  await expect(report([entry], 'https://other.test')).resolves.toMatchObject({ status: 403 });
  await expect(report([{ ...entry, message: 'private' }])).resolves.toMatchObject({ status: 400 });
  await expect(report([{ ...entry, event: 'server.failed' }])).resolves.toMatchObject({ status: 400 });
  await expect(report(Array.from({ length: 9 }, () => entry))).resolves.toMatchObject({ status: 400 });
  await expect(report(['a'.repeat(5000)])).resolves.toMatchObject({ status: 413 });
  await expect(report([entry])).resolves.toMatchObject({ status: 204 });
  expect(records().filter(({ source }) => source === 'web')).toMatchObject([{ ...entry, level: 'error' }]);
  expect(read()).not.toMatch(/private|diagnostics/);
});

it('preserves a committed write when the log directory is unavailable', async () => {
  const { options, dispose } = temporaryDatabase();
  onTestFinished(dispose);
  let written = '';
  vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
    written += String(chunk);
    return true;
  });
  writeFileSync(options.logs, 'blocked');
  const logger = createLogger(options.logs, 'server');
  const core = await createCore({ ...options, log: logger.log });
  onTestFinished(() => {
    core.close();
  });
  await core.settings.set({ key: systemProxy, value: 'on' });
  expect(await core.settings.get(systemProxy)).toMatchObject({ value: 'on' });
  expect(written).toContain('settings.changed');
  expect(written).not.toContain('"on"');
});

it('reports client failures using only route templates and correlates invalid responses', async () => {
  const requestId = randomUUID();
  const report = vi.fn();
  const fetch = vi.fn()
    .mockRejectedValueOnce(new TypeError('private-path'))
    .mockResolvedValueOnce(Response.json({ name: 'private-name' }, { headers: { [requestHeader]: requestId } }))
    .mockResolvedValueOnce(Response.json({ config: { apiToken: 'private-token' } }));
  vi.stubGlobal('fetch', fetch);
  const client = createClient('http://127.0.0.1', { client: 'web', report });
  await expect(client.providers.models('private-id')).rejects.toThrow();
  await expect(client.settings.list()).rejects.toThrow();
  await expect(client.sources.get('private-id')).rejects.toThrow();
  expect(report.mock.calls[0][0]).toMatchObject({
    event: 'web.request.failed',
    traceId: fetch.mock.calls[0][1].headers.get(traceHeader),
    method: 'GET',
    route: '/api/v1/providers/:id/models',
  });
  expect(report.mock.calls[1][0]).toMatchObject({
    event: 'web.response.invalid',
    traceId: fetch.mock.calls[1][1].headers.get(traceHeader),
    requestId,
    errorType: 'ZodError',
    status: 200,
  });
  expect(report.mock.calls[2][0]).toMatchObject({ event: 'web.response.invalid', method: 'GET', route: '/api/v1/data-sources/:id' });
  expect(JSON.stringify(report.mock.calls)).not.toContain('private');
});

it('buffers only recent Web events during an outage and retries on reconnect without recursive requests', async () => {
  const request = Promise.withResolvers<Response>();
  const fetch = vi.fn().mockReturnValueOnce(request.promise).mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetch);
  const report = createWebReporter('http://127.0.0.1');
  const traceId = randomUUID();
  for (let i = 0; i < 50; i++) {
    report({ event: 'web.request.failed', traceId, durationMs: i });
  }
  request.reject(new Error('private reason'));
  await new Promise((resolve) => setImmediate(resolve));
  expect(fetch).toHaveBeenCalledOnce();
  report({ event: 'web.stream.reconnected', traceId });
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(5));
  const entries = fetch.mock.calls.slice(1).flatMap(([, options]) => JSON.parse(options.body));
  expect(entries).toHaveLength(32);
  expect(entries[0]).toMatchObject({ durationMs: 19 });
  expect(entries.at(-1)).toMatchObject({ event: 'web.stream.reconnected', observedAt: expect.any(Number) });
});
