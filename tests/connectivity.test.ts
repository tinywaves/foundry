import { once } from 'node:events';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { openTestApp } from './fixture';
import { createClient } from '../packages/client/src';
import { configureDevelopment, ensureServer, getPaths, serverURL } from '../packages/runtime/src';

it(
  'isolates development from the built server and data directory by default',
  ({ onTestFinished }) => {
    onTestFinished(() => {
      vi.unstubAllEnvs();
    });
    vi.stubEnv('FOUNDRY_PORT', undefined);
    vi.stubEnv('FOUNDRY_HOME', undefined);
    expect(serverURL()).toBe('http://127.0.0.1:11111');
    expect(getPaths().root).toBe(path.join(homedir(), '.foundry'));

    configureDevelopment();
    expect(serverURL()).toBe('http://127.0.0.1:11112');
    expect(getPaths().root).toBe(path.join(homedir(), '.foundry-dev'));
  },
);

it(
  'keeps explicit development overrides and gives the CLI port precedence',
  ({ onTestFinished }) => {
    onTestFinished(() => {
      vi.unstubAllEnvs();
    });
    vi.stubEnv('FOUNDRY_PORT', '12120');
    vi.stubEnv('FOUNDRY_HOME', 'custom-home');
    configureDevelopment();
    expect(serverURL()).toBe('http://127.0.0.1:12120');
    expect(serverURL('12121')).toBe('http://127.0.0.1:12121');
    expect(getPaths().root).toBe(path.resolve('custom-home'));
  },
);

it('reuses an API-only server without requesting an application endpoint', async ({ onTestFinished }) => {
  const { app, close } = await openTestApp();
  onTestFinished(close);
  const requests: string[] = [];
  const server = createServer(async (req, res) => {
    requests.push(`${req.method} ${req.url}`);
    const response = await app.request(req.url ?? '/', { method: req.method });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Missing port');
    }
    const url = serverURL(String(address.port));
    await expect(ensureServer(url)).resolves.toBeUndefined();
    expect(requests).toEqual(['HEAD /']);
  } finally {
    server.close();
  }
});

it.each([
  [503, 'Foundry/1', 'Server returned HTTP 503'],
  [200, 'Foundry/2', 'Incompatible Foundry server'],
  [200, 'Other', 'Incompatible Foundry server'],
  [404, 'Other', 'Incompatible Foundry server'],
] as const)('rejects HTTP %i from %s', async (status, identity, message) => {
  const server = createServer((_req, res) => res.writeHead(status, { Server: identity }).end());
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Missing port');
    }
    const url = serverURL(String(address.port));
    await expect(ensureServer(url)).rejects.toThrow(message);
  } finally {
    server.close();
  }
});

it('lets an event stream reconnect and only replaces it after a terminal error', ({ onTestFinished }) => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const streams: Stream[] = [];
  class Stream extends EventTarget {
    readonly CLOSED = 2;
    readyState = 0;
    constructor() {
      super();
      streams.push(this);
    }

    close() {
      this.readyState = this.CLOSED;
    }
  }
  vi.stubGlobal('EventSource', Stream);
  const refresh = vi.fn();
  const unsubscribe = createClient(serverURL('12345')).subscribe(refresh);
  streams[0].dispatchEvent(new Event('open'));
  streams[0].dispatchEvent(new Event('error'));
  vi.runOnlyPendingTimers();
  expect(streams).toHaveLength(1);
  streams[0].close();
  streams[0].dispatchEvent(new Event('error'));
  vi.runOnlyPendingTimers();
  expect(streams).toHaveLength(2);
  streams[1].dispatchEvent(new Event('open'));
  expect(refresh).toHaveBeenCalledTimes(2);
  streams[1].close();
  streams[1].dispatchEvent(new Event('error'));
  unsubscribe();
  vi.runOnlyPendingTimers();
  expect(streams).toHaveLength(2);
});
