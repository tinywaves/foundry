import path from 'node:path';
import { existsSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import SQLite from 'better-sqlite3';
import { afterEach, expect, it, onTestFinished, vi } from 'vitest';
import { colorTheme, dataSourceHeader, dataSourcesPath, providerInput, settingsPath, sourceTarget } from '@foundry/contracts';
import type { SourceInput } from '@foundry/contracts';
import { createClient } from '../../../../../packages/client/src';
import { createApp } from '../../../../../apps/server/src/app';
import { openTestApp, temporaryDatabase } from '../../../../../tests/fixture';
import { createCore } from '../../create-core';
import type { Statement } from './adapters/cloudflare-d1-sqlite-database/transport';

const source: SourceInput = {
  name: 'Cloud',
  from: 'cloudflare-d1',
  config: {
    accountId: 'a'.repeat(32),
    databaseId: '0c323e8e-20ed-46a1-a853-bdb43f676b93',
    apiToken: 'private-api-token',
  },
};
const account = { accountId: source.config.accountId, apiToken: source.config.apiToken };
const databasesUrl = `https://api.cloudflare.com/client/v4/accounts/${account.accountId}/d1/database`;
const provider = providerInput.parse({
  name: 'Local provider',
  baseUrl: 'https://example.org/v1',
  protocol: 'openai-chat',
  description: 'Public text',
  apiKey: 'sensitive-provider-key',
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function savedSource(file: string, id: string) {
  return JSON.parse(readFileSync(file, 'utf8')).dataSource.sources[id];
}

function listPage(result: unknown[], page = 1, total = result.length) {
  return Response.json({
    success: true,
    result,
    result_info: { page, per_page: 100, total_pages: Math.ceil(total / 100), total_count: total },
  });
}

function mockDatabase() {
  const db = new SQLite(':memory:');
  onTestFinished(() => {
    db.close();
  });
  const execute = db.transaction((batch: Statement[]) => batch.map(({ sql, params = [] }) => {
    if (params.some((value) => typeof value !== 'string')) {
      throw new Error('Cloudflare D1 SQLite Database REST parameters must be strings');
    }
    const statement = db.prepare(sql);
    const rows = statement.reader ? statement.raw().all(...params) : [];
    if (!statement.reader) {
      statement.run(...params);
    }
    return { success: true, results: { columns: [], rows } };
  }));
  return { db, execute };
}

async function setup() {
  const targets = new Map<string, ReturnType<typeof mockDatabase>>();
  function addDatabase({ accountId, databaseId }: SourceInput['config']) {
    const target = mockDatabase();
    targets.set(`https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/raw`, target);
    return target.db;
  }
  const db = addDatabase(source.config);
  const { options, dispose } = temporaryDatabase();
  let core = await createCore(options);
  let app = createApp(core);
  onTestFinished(() => {
    core.close();
    dispose();
  });
  const state = {
    online: true,
    tokens: new Set([source.config.apiToken]),
    pages: [] as number[],
    batches: 0,
    queries: [] as string[],
    responses: [] as Response[],
  };
  vi.stubGlobal('fetch', async (input: string | URL, init: RequestInit) => {
    const url = new URL(input);
    if (url.origin === options.url) {
      if (url.pathname === `${dataSourcesPath}/d1/databases`) {
        expect(init.method).toBe('POST');
        expect(url.search).toBe('');
      }
      return app.request(url.href, init);
    }
    if (!state.online) {
      throw new Error('Offline');
    }
    const headers = new Headers(init.headers);
    expect(init.redirect).toBe('error');
    expect(['X-Auth-Key', 'X-Auth-Email', 'X-Auth-User-Service-Key'].some((name) => headers.has(name))).toBe(false);
    const authorization = headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ') || !state.tokens.has(authorization.slice(7))) {
      return new Response(null, { status: 403 });
    }
    if (init.method === 'GET') {
      expect(url.origin + url.pathname).toBe(databasesUrl);
      expect(url.href).not.toContain(account.apiToken);
      expect(url.searchParams.get('per_page')).toBe('100');
      state.pages.push(Number(url.searchParams.get('page')));
      return state.responses.shift() ?? new Response(null, { status: 404 });
    }
    expect(init.method).toBe('POST');
    const target = targets.get(url.href);
    expect(target).toBeDefined();
    const query = JSON.parse(init.body as string);
    const batch: Statement[] = query.batch ?? [query];
    expect(Array.isArray(query.batch)).toBe(batch.length > 1);
    if (query.batch) {
      state.batches++;
    }
    state.queries.push(...batch.map(({ sql }) => sql));
    return state.responses.shift() ?? Response.json({ success: true, result: target!.execute(batch) });
  });
  return {
    db,
    addDatabase,
    state,
    options,
    core,
    client: createClient(options.url),
    reopen: async () => {
      core.close();
      core = await createCore(options);
      app = createApp(core);
    },
  };
}

it.each(['local', 'remote'])('tests Local SQLite and reselects the %s source without reconnecting or saving', async (active) => {
  const { client, core, state, options } = await setup();
  const added = await client.sources.execute({ action: 'add', source });
  const status = active === 'local' ? added : await client.sources.execute({ action: 'switch', id: added.sources[1].id });
  const workspace = core.sources.workspace();
  const config = statSync(options.config);
  const events = vi.fn();
  core.subscribe(events);
  state.queries.length = 0;
  expect(await client.sources.execute({ action: 'test', id: 'local' })).toEqual(status);
  expect(await client.sources.execute({ action: 'switch', id: status.active })).toEqual(status);
  expect(core.sources.workspace()).toBe(workspace);
  expect(statSync(options.config).ino).toBe(config.ino);
  expect(events).not.toHaveBeenCalled();
  expect(state.queries).toEqual([]);
});

it('checks Local SQLite history without migrating, repairing or creating a database', async () => {
  const { client, core, options, state } = await setup();
  const added = await client.sources.execute({ action: 'add', source });
  const active = await client.sources.execute({ action: 'switch', id: added.sources[1].id });
  const test = () => client.sources.execute({ action: 'test', id: 'local' });
  const events = vi.fn();
  core.subscribe(events);
  state.online = false;
  const db = new SQLite(options.database);
  try {
    db.exec('DROP TABLE providers');
    await expect(test()).rejects.toMatchObject({ code: 'SOURCE_SCHEMA' });
    db.exec('DELETE FROM __drizzle_migrations WHERE rowid = (SELECT max(rowid) FROM __drizzle_migrations)');
    expect(await test()).toEqual(active);
    expect(db.prepare('SELECT name FROM sqlite_schema WHERE name = \'providers\'').get()).toBeUndefined();
    expect(existsSync(options.backups)).toBe(false);
    db.exec('UPDATE __drizzle_migrations SET hash = \'unrecognized\'');
    await expect(test()).rejects.toMatchObject({ code: 'SOURCE_SCHEMA' });
  } finally {
    db.close();
  }
  renameSync(options.database, path.join(options.root, 'saved.db'));
  await expect(test()).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE', message: expect.not.stringContaining(options.database) });
  expect(existsSync(options.database)).toBe(false);
  expect(await client.sources.list()).toEqual(active);
  expect(events).not.toHaveBeenCalled();
});

it('keeps the selected remote lazy but allows retrying a failed open with switch', async () => {
  const { client, state, reopen } = await setup();
  const added = await client.sources.execute({ action: 'add', source });
  const input = { action: 'switch', id: added.sources[1].id } as const;
  const active = await client.sources.execute(input);
  await reopen();
  state.queries.length = 0;
  expect(await client.sources.execute(input)).toEqual(active);
  expect(state.queries).toEqual([]);
  state.online = false;
  await expect(client.settings.list()).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
  await expect(client.sources.execute(input)).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
  state.online = true;
  expect(await client.sources.execute(input)).toEqual(active);
  expect(state.queries.length).toBeGreaterThan(0);
});

it('lists exactly the advertised Cloudflare D1 SQLite Database pages without opening or saving a source', async () => {
  vi.stubEnv('CLOUDFLARE_BASE_URL', 'https://unexpected.invalid');
  vi.stubEnv('CLOUDFLARE_API_TOKEN', 'ambient-token');
  vi.stubEnv('CLOUDFLARE_API_KEY', 'ambient-key');
  vi.stubEnv('CLOUDFLARE_EMAIL', 'ambient@example.org');
  vi.stubEnv('CLOUDFLARE_API_USER_SERVICE_KEY', 'ambient-service-key');
  const { client, core, db, options, state } = await setup();
  const changed = vi.fn();
  core.subscribe(changed);
  const before = readFileSync(options.config, 'utf8');
  const databases = Array.from({ length: 101 }, (_, i) => ({
    uuid: `0c323e8e-20ed-46a1-a853-${String(i).padStart(12, '0')}`,
    name: `Project ${i}`,
    version: 'production',
  }));
  const expected = databases.map(({ uuid, name }) => ({ id: uuid, name }));
  state.responses.push(listPage(databases.slice(0, 100), 1, 101), listPage(databases.slice(100), 2, 101));
  expect(await client.sources.d1Databases(account)).toEqual(expected);
  expect(state.pages.splice(0)).toEqual([1, 2]);
  state.responses.push(listPage(databases.slice(0, 100)));
  expect(await client.sources.d1Databases(account)).toEqual(expected.slice(0, 100));
  expect(state.pages.splice(0)).toEqual([1]);
  state.responses.push(listPage([]));
  expect(await client.sources.d1Databases(account)).toEqual([]);
  expect(state.pages).toEqual([1]);
  expect(state.queries).toEqual([]);
  expect(db.prepare('SELECT name FROM sqlite_schema').all()).toEqual([]);
  expect(readFileSync(options.config, 'utf8')).toBe(before);
  expect(changed).not.toHaveBeenCalled();
});

it('validates Cloudflare D1 SQLite Database listing requests and responses and redacts tokens from Cloudflare errors', async () => {
  const { client, state } = await setup();
  const list = client.sources.d1Databases;
  await expect(list({ ...account, accountId: ' ' })).rejects.toMatchObject({ code: 'INVALID_SOURCE' });
  await expect(list({ ...account, apiToken: '' })).rejects.toMatchObject({ code: 'INVALID_SOURCE' });
  expect(state.pages).toEqual([]);
  state.responses.push(listPage([{ name: 'Missing UUID' }]));
  await expect(list(account)).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
  const message = `Cannot list databases with ${account.apiToken}`;
  state.responses.push(Response.json({ success: false, errors: [{ code: 7403, message }] }, { status: 403 }));
  await expect(list(account)).rejects.toMatchObject({ code: 'SOURCE_AUTH', message: expect.not.stringContaining(account.apiToken) });
  state.responses.push(Response.json({ success: false, errors: [{ code: 9999, message }] }));
  const failure = list(account);
  await expect(failure).rejects.toThrow('Cannot list databases');
  await expect(failure).rejects.toMatchObject({ code: 'SOURCE_D1_ERROR', message: expect.not.stringContaining(account.apiToken) });
});

it('sends nonempty IDs as individual URL segments and never saves a rejected connection', async () => {
  const { app, options, close } = await openTestApp();
  onTestFinished(close);
  const request = vi.fn((_url: URL | string) => Promise.resolve(Response.json({ success: false }, { status: 404 })));
  vi.stubGlobal('fetch', request);
  const before = readFileSync(options.config, 'utf8');
  const add = (accountId: string, databaseId: string) => app.request(dataSourcesPath, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'add', source: { ...source, config: { ...source.config, accountId, databaseId } } }),
  });
  const blank = await add(' ', 'db');
  expect(blank.status).toBe(400);
  const normalized = await add('account', '..');
  expect(normalized.status).toBe(503);
  expect(request).not.toHaveBeenCalled();
  const result = await add(' team/demo ', ' db?foo#bar ');
  expect(result.status).toBe(503);
  expect(await result.json()).toMatchObject({ error: { code: 'SOURCE_UNAVAILABLE' } });
  expect(new URL(request.mock.calls[0][0]).href).toBe('https://api.cloudflare.com/client/v4/accounts/team%2Fdemo/d1/database/db%3Ffoo%23bar/raw');
  expect(readFileSync(options.config, 'utf8')).toBe(before);
});

it('rechecks the Cloudflare D1 SQLite Database connection before adding it and initializes only after a successful read-only check', async () => {
  const { client, core, db, options, state } = await setup();
  const changed = vi.fn();
  core.subscribe(changed);
  const before = readFileSync(options.config, 'utf8');
  await client.sources.execute({ action: 'test-config', source });
  const checks = state.queries.splice(0);
  expect(checks).toEqual([expect.stringMatching(/^select .*sqlite_schema/i)]);
  expect(state.batches).toBe(0);
  const message = 'The specified database could not be found.';
  for (const action of ['add', 'test-config'] as const) {
    state.responses.push(Response.json({ success: false, errors: [{ code: 7404, message }] }, { status: 404 }));
    await expect(client.sources.execute({ action, source })).rejects.toMatchObject({ code: 'SOURCE_D1_NOT_FOUND' });
    expect(state.queries.splice(0)).toEqual(checks);
  }
  expect(readFileSync(options.config, 'utf8')).toBe(before);
  expect(db.prepare('SELECT name FROM sqlite_schema').all()).toEqual([]);
  expect(changed).not.toHaveBeenCalled();
  await client.sources.execute({ action: 'add', source });
  expect(state.batches).toBeGreaterThan(0);
  expect(state.queries[0]).toBe(checks[0]);
  expect(state.queries.slice(1).join(' ')).not.toContain('sqlite_schema');
  expect(db.prepare('SELECT name FROM sqlite_schema WHERE name = \'providers\'').get()).toEqual({ name: 'providers' });
  expect(changed).toHaveBeenCalledExactlyOnceWith({ type: 'sources.changed', reload: false });
});

it('maps common Cloudflare D1 SQLite Database connection errors by code and preserves other Cloudflare reasons', async () => {
  const { client, state } = await setup();
  const test = () => client.sources.execute({ action: 'test-config', source });
  for (const [code, expected] of [
    [7003, 'SOURCE_D1_ROUTE'],
    [7404, 'SOURCE_D1_NOT_FOUND'],
    [7406, 'SOURCE_D1_LIMIT'],
    [7429, 'SOURCE_D1_OVERLOADED'],
  ] as const) {
    state.responses.push(Response.json({ success: false, errors: [{ code, message: 'Provider error' }] }, { status: 400 }));
    const rejected = test();
    await expect(rejected).rejects.toMatchObject({ code: expected, message: expect.not.stringContaining('Provider error') });
    await expect(rejected).rejects.toThrow('Cloudflare D1 SQLite Database');
  }
  const message = 'D1_ERROR: no such column: example';
  state.responses.push(Response.json({ success: false, errors: [{ code: 7500, message }] }, { status: 400 }));
  await expect(test()).rejects.toMatchObject({ code: 'SOURCE_D1_ERROR', message });
});

it('redacts echoed Cloudflare D1 SQLite Database tokens and distinguishes authentication errors from unavailable responses', async () => {
  const { client, state } = await setup();
  const test = () => client.sources.execute({ action: 'test-config', source });
  const message = `Unknown database for Bearer ${source.config.apiToken}`;
  state.responses.push(Response.json({ success: false, errors: [{ code: 9999, message }] }, { status: 403 }));
  const rejected = test();
  await expect(rejected).rejects.toThrow('Unknown database');
  await expect(rejected).rejects.toMatchObject({
    code: 'SOURCE_D1_ERROR',
    message: expect.not.stringContaining(source.config.apiToken),
  });
  for (const code of [7403, 10_000, 9109]) {
    state.responses.push(Response.json({ success: false, errors: [{ code, message }] }, { status: 400 }));
    await expect(test()).rejects.toMatchObject({ code: 'SOURCE_AUTH', message: expect.not.stringContaining(source.config.apiToken) });
  }
  state.responses.push(Response.json({
    success: false,
    errors: [{ code: 6003, message: 'Invalid request headers', error_chain: [{ code: 6111, message: 'Invalid authorization header' }] }],
  }, { status: 400 }));
  await expect(test()).rejects.toMatchObject({ code: 'SOURCE_AUTH' });
  for (const status of [401, 403]) {
    state.responses.push(new Response(null, { status }));
    await expect(test()).rejects.toMatchObject({ code: 'SOURCE_AUTH' });
  }
  state.responses.push(new Response('Invalid gateway response', { status: 502 }));
  await expect(test()).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
  state.online = false;
  await expect(test()).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
});

it('does not publish Cloudflare D1 SQLite Database workspace query errors as connection failure details', async () => {
  const { client, state } = await setup();
  const added = await client.sources.execute({ action: 'add', source });
  await client.sources.execute({ action: 'switch', id: added.sources[1].id });
  state.responses.push(Response.json({ success: false, errors: [{ code: 7500, message: `Query failed with ${provider.apiKey}` }] }));
  await expect(client.providers.list()).rejects.toMatchObject({
    code: 'SOURCE_UNAVAILABLE',
    message: expect.not.stringContaining(provider.apiKey!),
  });
});

it('does not retry a failed Cloudflare D1 SQLite Database write', async () => {
  const { client, db, state } = await setup();
  const added = await client.sources.execute({ action: 'add', source });
  await client.sources.execute({ action: 'switch', id: added.sources[1].id });
  state.queries.length = 0;
  state.responses.push(Response.json({ success: false }, { status: 500 }));
  await expect(client.providers.create(provider)).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
  expect(state.queries).toEqual([expect.stringMatching(/^insert into /i)]);
  expect(db.prepare('SELECT id FROM providers').all()).toEqual([]);
});

it('returns an isolated detail with the saved token only for the requested source', async () => {
  const { client, core, state, options } = await setup();
  const added = await client.sources.execute({ action: 'add', source });
  const { id } = added.sources[1];
  state.online = false;
  expect(await client.sources.get('local')).toEqual(added.sources[0]);
  const detail = core.sources.get(id);
  detail.config.apiToken = 'modified';
  expect(await client.sources.get(id)).toEqual({ id, ...source });
  const response = await fetch(`${options.url}${dataSourcesPath}/${id}`);
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(JSON.stringify(await client.sources.list())).not.toContain(source.config.apiToken);
  await expect(client.sources.get(source.config.databaseId)).rejects.toMatchObject({ code: 'INVALID_SOURCE' });
  await expect(client.sources.execute({ action: 'edit', id: 'local', changes: { name: 'Wrong', ...source.config } })).rejects.toMatchObject({ code: 'INVALID_SOURCE' });
  expect(await client.sources.get('local')).toEqual(added.sources[0]);
});

it('checks the saved database before renaming without reopening it or reloading clients', async () => {
  const { client, core, state, options } = await setup();
  const added = await client.sources.execute({ action: 'add', source });
  const { id } = added.sources[1];
  await client.sources.execute({ action: 'switch', id });
  const workspace = core.sources.workspace();
  const events = vi.fn();
  core.subscribe(events);
  state.online = false;
  await expect(client.sources.execute({ action: 'edit', id, changes: { name: 'Offline' } })).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
  expect(savedSource(options.config, id)).toEqual(source);
  expect(events).not.toHaveBeenCalled();
  state.online = true;
  state.queries.length = 0;
  const changes = { ...source.config, name: 'Renamed', accountId: ` ${source.config.accountId.toUpperCase()} ` };
  const edited = await client.sources.execute({ action: 'edit', id, changes });
  expect(state.queries).toEqual([expect.stringMatching(/^select .*sqlite_schema/i), expect.stringMatching(/^select .*__drizzle_migrations/i)]);
  expect(core.sources.workspace()).toBe(workspace);
  expect(edited.active).toBe(id);
  expect(JSON.stringify(edited)).not.toContain(source.config.apiToken);
  expect(savedSource(options.config, id)).toEqual({ ...source, name: changes.name });
  expect(events).toHaveBeenCalledExactlyOnceWith({ type: 'sources.changed', reload: false });
});

it('edits an inactive connection in place and rejects duplicate addresses', async () => {
  const { client, core, options, state, addDatabase } = await setup();
  const added = await client.sources.execute({ action: 'add', source });
  const { id } = added.sources[1];
  const events = vi.fn();
  core.subscribe(events);
  const config = { ...source.config, accountId: 'b'.repeat(32) };
  const db = addDatabase(config);
  const changes = { name: 'Other', accountId: config.accountId };
  state.responses.push(Response.json({ success: false, errors: [{ code: 7404 }] }));
  await expect(client.sources.execute({ action: 'edit', id, changes })).rejects.toMatchObject({ code: 'SOURCE_D1_NOT_FOUND' });
  expect(db.prepare('SELECT name FROM sqlite_schema').all()).toEqual([]);
  expect(savedSource(options.config, id)).toEqual(source);
  expect(events).not.toHaveBeenCalled();
  const edited = await client.sources.execute({ action: 'edit', id, changes });
  expect(edited.sources.map((entry) => entry.id)).toEqual(['local', id]);
  expect(edited.active).toBe('local');
  expect(savedSource(options.config, id)).toEqual({ ...source, name: changes.name, config });
  expect(events).toHaveBeenCalledExactlyOnceWith({ type: 'sources.changed', reload: false });
  await client.sources.execute({ action: 'add', source });
  state.queries.length = 0;
  await expect(client.sources.execute({ action: 'edit', id, changes: { name: 'Duplicate', ...source.config } })).rejects.toMatchObject({ code: 'SOURCE_DUPLICATE' });
  expect(state.queries).toEqual([]);
  expect(savedSource(options.config, id)).toEqual({ ...source, name: changes.name, config });
});

it('rejects a token update if the saved database was emptied or the connection check fails', async () => {
  const { client, core, options, state } = await setup();
  const added = await client.sources.execute({ action: 'add', source });
  const { id } = added.sources[1];
  await client.sources.execute({ action: 'switch', id });
  const workspace = core.sources.workspace();
  const events = vi.fn();
  core.subscribe(events);
  const apiToken = 'replacement-token';
  state.tokens.add(apiToken);
  const edit = () => client.sources.execute({ action: 'edit', id, changes: { name: 'Other', apiToken } });
  state.responses.push(Response.json({ success: true, result: [{ success: true, results: { rows: [] } }] }));
  await expect(edit()).rejects.toMatchObject({ code: 'SOURCE_SCHEMA' });
  state.responses.push(Response.json({ success: false, errors: [{ code: 9999, message: `Inactive token ${apiToken}` }] }));
  await expect(edit()).rejects.toMatchObject({ code: 'SOURCE_D1_ERROR', message: 'Inactive token [redacted]' });
  expect(savedSource(options.config, id)).toEqual(source);
  expect(core.sources.workspace()).toBe(workspace);
  expect(events).not.toHaveBeenCalled();
});

it.each([{ accountId: 'b'.repeat(32) }, { databaseId: 'new-db' }])('preserves the active ID and rejects stale requests and previews after editing %o', async (address) => {
  const { client, core, options, state, db, addDatabase, reopen } = await setup();
  const added = await client.sources.execute({ action: 'add', source });
  const { id } = added.sources[1];
  await client.sources.execute({ action: 'switch', id });
  const response = await fetch(`${options.url}${settingsPath}`);
  const pin = response.headers.get(dataSourceHeader);
  expect(pin).toBe(sourceTarget(id, source));
  expect(pin).not.toContain(source.config.apiToken);
  const stale = createClient(options.url, { client: 'web', source: pin!, report: vi.fn() });
  const cli = createClient(options.url, { client: 'cli', traceId: '0c323e8e-20ed-46a1-a853-bdb43f676b93' });
  await stale.settings.get(colorTheme);
  await cli.settings.get(colorTheme);
  const password = 'backup passphrase';
  const { archive } = await client.backup.create(password);
  const { revision } = await client.backup.inspect({ archive, password });
  const config = { ...source.config, ...address };
  const target = addDatabase(config);
  const events = vi.fn();
  core.subscribe(events);
  const edited = await client.sources.execute({ action: 'edit', id, changes: { name: 'Other', ...address } });
  expect(edited.active).toBe(id);
  expect(edited.sources.map((entry) => entry.id)).toEqual(['local', id]);
  expect(savedSource(options.config, id)).toEqual({ ...source, name: 'Other', config });
  expect(events).toHaveBeenCalledExactlyOnceWith({ type: 'sources.changed', reload: true });
  expect(await client.sources.get(id)).toEqual({ id, ...source, name: 'Other', config });
  await expect(stale.settings.set({ key: colorTheme, value: 'dark' })).rejects.toMatchObject({ code: 'SOURCE_CHANGED' });
  await expect(cli.settings.set({ key: colorTheme, value: 'dark' })).rejects.toMatchObject({ code: 'SOURCE_CHANGED' });
  await expect(client.backup.restore({ archive, password, revision })).rejects.toMatchObject({ code: 'BACKUP_CHANGED' });
  const current = createClient(options.url, { client: 'web', source: core.sources.target, report: vi.fn() });
  await current.settings.set({ key: colorTheme, value: 'light' });
  expect(target.prepare('SELECT value FROM settings').get()).toEqual({ value: 'light' });
  expect(db.prepare('SELECT value FROM settings').all()).toEqual([]);
  await reopen();
  const reopened = await client.sources.list();
  expect(reopened.active).toBe(id);
  expect(await current.settings.get(colorTheme)).toMatchObject({ value: 'light' });
  state.responses.push(Response.json({ success: false, errors: [{ code: 7500, message: 'Private query' }] }));
  await expect(client.providers.list()).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
});

it('opens the selected database without transferring rows and recovers offline', async () => {
  const { core, db, client, state, options, reopen } = await setup();
  const { sources, settings, providers } = client;
  const events = vi.fn();
  core.subscribe(events);
  const cli = createClient(options.url, { client: 'cli', traceId: '0c323e8e-20ed-46a1-a853-bdb43f676b93' });
  await sources.execute({ action: 'test-config', source });
  expect(db.prepare('SELECT name FROM sqlite_schema').all()).toEqual([]);
  expect(readFileSync(options.config, 'utf8')).not.toContain(source.config.apiToken);
  const local = await providers.create(provider);
  await cli.providers.get(local.id);
  await settings.set({ key: colorTheme, value: 'light' });
  const stale = createClient(options.url, { client: 'web', source: 'local', report: vi.fn() });
  const added = await sources.execute({ action: 'add', source });
  expect(added.active).toBe('local');
  expect(added.sources).toHaveLength(2);
  expect(events).toHaveBeenLastCalledWith({ type: 'sources.changed', reload: false });
  const { id } = added.sources[1];
  expect(db.prepare('SELECT name FROM sqlite_schema WHERE type = \'trigger\' OR name = \'__foundry_d1\'').all()).toEqual([]);
  expect(JSON.stringify(added)).not.toContain(source.config.apiToken);
  expect(savedSource(options.config, id)).toEqual(source);
  expect(readdirSync(path.dirname(options.database))).not.toContain('providers.key');
  await expect(sources.execute({ action: 'add', source })).rejects.toMatchObject({ code: 'SOURCE_DUPLICATE' });
  const invalid = 'rejected-token';
  await expect(sources.execute({ action: 'edit', id, changes: { name: 'Wrong', apiToken: invalid } })).rejects.toMatchObject({
    code: 'SOURCE_AUTH',
    message: expect.not.stringContaining(invalid),
  });
  expect(savedSource(options.config, id)).toEqual(source);
  state.online = false;
  await expect(sources.execute({ action: 'switch', id })).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
  expect(await providers.list()).toMatchObject([{ id: local.id }]);
  state.online = true;
  await sources.execute({ action: 'switch', id });
  expect(events).toHaveBeenLastCalledWith({ type: 'sources.changed', reload: true });
  expect(await providers.list()).toEqual([]);
  expect(await settings.get(colorTheme)).toMatchObject({ value: 'system' });
  await expect(cli.providers.update(local.id, provider)).rejects.toMatchObject({ code: 'SOURCE_CHANGED' });
  await expect(stale.settings.set({ key: colorTheme, value: 'dark' })).rejects.toMatchObject({ code: 'SOURCE_CHANGED' });
  const remote = await providers.create({ ...provider, name: 'Remote' });
  await settings.set({ key: colorTheme, value: 'dark' });
  const row = db.prepare('SELECT * FROM providers').get();
  expect(row).toMatchObject({ name: 'Remote', description: provider.description, api_key: provider.apiKey });
  expect(JSON.stringify(await core.providers.list())).not.toContain(provider.apiKey);
  expect(db.prepare('SELECT value FROM settings').get()).toEqual({ value: 'dark' });
  await providers.update(remote.id, { ...provider, name: 'Updated' }, remote.updatedAt);
  await expect(providers.update(remote.id, provider, remote.updatedAt)).rejects.toMatchObject({ code: 'PROVIDER_CHANGED' });
  await reopen();
  expect(await providers.get(remote.id)).toMatchObject({ name: 'Updated', apiKey: provider.apiKey });
  state.online = false;
  await expect(providers.list()).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
  await expect(providers.create(provider)).rejects.toMatchObject({
    code: 'SOURCE_UNAVAILABLE',
    message: expect.not.stringContaining(provider.apiKey!),
  });
  await reopen();
  await expect(providers.list()).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
  expect(await sources.list()).toMatchObject({ active: id });
  await expect(sources.execute({ action: 'remove', id })).rejects.toMatchObject({ code: 'INVALID_SOURCE' });
  await sources.execute({ action: 'switch', id: 'local' });
  expect(await settings.get(colorTheme)).toMatchObject({ value: 'light' });
  expect(await providers.list()).toMatchObject([{ id: local.id }]);
  await sources.execute({ action: 'remove', id });
  await expect(sources.execute({ action: 'remove', id: 'local' })).rejects.toMatchObject({ code: 'INVALID_SOURCE' });
  expect(db.prepare('SELECT name FROM providers').get()).toEqual({ name: 'Updated' });
});

it('shares provider keys across devices with independent Cloudflare D1 SQLite Database tokens and persists token edits locally', async () => {
  const { client, core, options, reopen, state } = await setup();
  const added = await client.sources.execute({ action: 'add', source });
  const { id } = added.sources[1];
  await client.sources.execute({ action: 'switch', id });
  const remote = await client.providers.create(provider);
  const other = temporaryDatabase();
  const device = await createCore(other.options);
  onTestFinished(() => {
    device.close();
    other.dispose();
  });
  const second = { ...source, config: { ...source.config, apiToken: 'other-device-token' } };
  state.tokens.add(second.config.apiToken);
  const result = await device.sources.execute({ action: 'add', source: second });
  await device.sources.execute({ action: 'switch', id: result.sources[1].id });
  expect(await device.providers.get(remote.id)).toMatchObject({ apiKey: provider.apiKey });
  await device.providers.update(remote.id, { ...provider, apiKey: 'updated-key' });
  expect(await client.providers.get(remote.id)).toMatchObject({ apiKey: 'updated-key' });
  const apiToken = 'replacement-token';
  const originalTarget = core.sources.target;
  state.tokens.delete(source.config.apiToken);
  state.tokens.add(apiToken);
  const events = vi.fn();
  core.subscribe(events);
  const edited = await client.sources.execute({ action: 'edit', id, changes: { name: source.name, apiToken } });
  expect(edited.active).toBe(id);
  expect(JSON.stringify(edited)).not.toContain(apiToken);
  expect(events).toHaveBeenCalledExactlyOnceWith({ type: 'sources.changed', reload: true });
  expect(await client.providers.get(remote.id)).toMatchObject({ apiKey: 'updated-key' });
  await client.sources.execute({ action: 'edit', id, changes: { name: 'Renamed' } });
  expect(core.sources.target).toBe(originalTarget);
  await reopen();
  expect(await client.providers.get(remote.id)).toMatchObject({ apiKey: 'updated-key' });
  expect(savedSource(options.config, id)).toEqual({
    name: 'Renamed',
    from: source.from,
    config: { ...source.config, apiToken },
  });
  expect(JSON.stringify(await client.sources.list())).not.toContain(apiToken);
  expect(savedSource(other.options.config, result.sources[1].id)).toEqual(second);
});

it('drains in-flight writes and serializes changes to the active connection', async () => {
  const { core, client } = await setup();
  const { sources } = client;
  const added = await sources.execute({ action: 'add', source });
  const id = added.sources[1].id;
  const gate = Promise.withResolvers<undefined>();
  const writing = core.sources.access('local', async () => {
    await gate.promise;
    await core.settings.set({ key: colorTheme, value: 'dark' });
  });
  const switching = core.sources.execute({ action: 'switch', id });
  await expect(core.sources.execute({ action: 'remove', id })).rejects.toMatchObject({ code: 'SOURCE_BUSY' });
  await vi.waitFor(async () => {
    await expect(client.settings.get(colorTheme)).rejects.toMatchObject({ code: 'SOURCE_CHANGED' });
  });
  expect(core.sources.active).toBe('local');
  gate.resolve(undefined);
  await writing;
  await switching;
  expect(await client.settings.get(colorTheme)).toMatchObject({ value: 'system' });
  await sources.execute({ action: 'switch', id: 'local' });
  expect(await client.settings.get(colorTheme)).toMatchObject({ value: 'dark' });
});

it('restores Local backups to Cloudflare D1 SQLite Database and rejects previews of another source or stale data', async () => {
  const { db, client } = await setup();
  const { sources, providers, backup } = client;
  const { id } = await providers.create(provider);
  const password = 'backup passphrase';
  const { archive } = await backup.create(password);
  const request = { archive, password };
  const local = await backup.inspect(request);
  const added = await sources.execute({ action: 'add', source });
  await sources.execute({ action: 'switch', id: added.sources[1].id });
  await expect(backup.restore({ ...request, revision: local.revision })).rejects.toMatchObject({ code: 'BACKUP_CHANGED' });
  const preview = await backup.inspect(request);
  await backup.restore({ ...request, revision: preview.revision });
  expect(await providers.get(id)).toMatchObject({ apiKey: provider.apiKey });
  expect(await backup.summary()).toMatchObject({ providers: 1 });
  expect(db.prepare('SELECT api_key FROM providers').get()).toEqual({ api_key: provider.apiKey });
  const { revision } = await backup.inspect(request);
  db.prepare('UPDATE providers SET name = ?').run('Concurrent change');
  await expect(backup.restore({ ...request, revision })).rejects.toMatchObject({ code: 'BACKUP_CHANGED' });
  expect(await providers.get(id)).toMatchObject({ name: 'Concurrent change' });
});

it('restores a password-protected Cloudflare D1 SQLite Database backup to Local SQLite', async () => {
  const { client } = await setup();
  const { sources, providers, backup } = client;
  const local = await providers.create(provider);
  const added = await sources.execute({ action: 'add', source });
  await sources.execute({ action: 'switch', id: added.sources[1].id });
  const { id } = await providers.create({ ...provider, name: 'Remote' });
  const password = 'backup passphrase';
  const remote = await backup.create(password);
  expect(remote.archive).toMatch(/^FOUNDRY\.1\./);
  expect(remote.archive).not.toContain(provider.apiKey);
  await expect(backup.inspect({ archive: remote.archive, password: 'wrong' })).rejects.toMatchObject({ code: 'INVALID_BACKUP' });
  await sources.execute({ action: 'switch', id: 'local' });
  expect(await providers.get(local.id)).toMatchObject({ name: provider.name });
  const reverse = { password, archive: remote.archive };
  const inspected = await backup.inspect(reverse);
  await backup.restore({ ...reverse, revision: inspected.revision });
  expect(await providers.get(id)).toMatchObject({ name: 'Remote', apiKey: provider.apiKey });
});

it('rejects encrypted Cloudflare D1 SQLite Database connections from the beta without changing the database or configuration', async () => {
  const { db, client, options, reopen } = await setup();
  const added = await client.sources.execute({ action: 'add', source });
  const { id, config } = added.sources[1];
  db.exec('CREATE TABLE __foundry_d1 (id INTEGER PRIMARY KEY, verifier TEXT NOT NULL, revision INTEGER NOT NULL)');
  db.prepare('INSERT INTO __foundry_d1 VALUES (1, ?, 3)').run('existing-verifier');
  await expect(client.sources.execute({ action: 'switch', id })).rejects.toMatchObject({ code: 'SOURCE_SCHEMA' });
  expect(db.prepare('SELECT * FROM __foundry_d1').get()).toEqual({ id: 1, verifier: 'existing-verifier', revision: 3 });
  const previous = JSON.parse(readFileSync(options.config, 'utf8'));
  previous.dataSource.sources[id].config = { ...config, credentials: 'sealed-credentials' };
  const raw = JSON.stringify(previous);
  writeFileSync(options.config, raw);
  await reopen();
  await expect(client.providers.list()).rejects.toMatchObject({ code: 'SOURCE_CONFIG' });
  expect(await client.sources.list()).toMatchObject({ problem: 'SOURCE_CONFIG' });
  expect(readFileSync(options.config, 'utf8')).toBe(raw);
});

it('leaves unrelated databases alone and requires explicit configuration repair', async () => {
  const { db, client, options, reopen } = await setup();
  db.exec('CREATE TABLE unrelated (id INTEGER)');
  await expect(client.sources.execute({ action: 'add', source })).rejects.toMatchObject({ code: 'SOURCE_SCHEMA' });
  expect(db.prepare('SELECT name FROM sqlite_schema').all()).toEqual([{ name: 'unrelated' }]);
  writeFileSync(options.config, '{');
  await reopen();
  await expect(client.settings.list()).rejects.toMatchObject({ code: 'SOURCE_CONFIG' });
  expect(await client.sources.list()).toMatchObject({ problem: 'SOURCE_CONFIG' });
  await client.sources.execute({ action: 'repair' });
  expect(readdirSync(options.root).some((file) => file.endsWith('.bak'))).toBe(true);
  expect(await client.providers.list()).toEqual([]);
});
