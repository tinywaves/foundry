import { once } from 'node:events';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { openTestApp } from './fixture';
import { createClient } from '../packages/client/src';
import { configureDevelopment, getPaths, serverURL } from '../packages/runtime/src';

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

it('checks the actual HTTP response through the shared client', async ({ onTestFinished }) => {
  const { app, close } = await openTestApp();
  onTestFinished(close);
  const server = createServer(async (req, res) => {
    const response = await app.request(req.url ?? '/');
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Missing port');
    }
    const url = serverURL(String(address.port));
    expect(await createClient(url).ping()).toEqual({
      service: 'foundry',
      status: 'ok',
      apiVersion: 1,
    });
    const response = await fetch(`${url}/api/v1/ping`);
    expect(response.headers.get('cache-control')).toBe('no-store');
  } finally {
    server.close();
  }
});

it.each([
  [503, 'Server returned HTTP 503'],
  [200, 'Incompatible Foundry server'],
] as const)('rejects unexpected servers returning HTTP %i', async (status, message) => {
  const server = createServer((_req, res) => res.writeHead(status).end('{"status":"ok"}'));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Missing port');
    }
    const url = serverURL(String(address.port));
    await expect(createClient(url).ping()).rejects.toThrow(message);
  } finally {
    server.close();
  }
});
