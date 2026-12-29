import { once } from 'node:events';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { afterEach, expect, it, onTestFinished, vi } from 'vitest';
import { providerInput, systemProxy } from '../packages/contracts/src';
import * as settings from '../packages/core/src/infra/proxy-settings';
import { systemProxyFor } from '../packages/core/src/infra/system-proxy';
import { openTestApp } from './fixture';

afterEach(() => {
  vi.restoreAllMocks();
});

async function listen(server: Server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  onTestFinished(async () => {
    server.close();
    await once(server, 'close');
  });
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Missing test port');
  }
  return `http://127.0.0.1:${address.port}`;
}

it('reads manual HTTP and HTTPS settings and exceptions from each desktop', () => {
  expect(settings.macProxy(`<dictionary> {
    ExceptionsList : <array> {
      0 : *.local
      1 : 10.0.0.0/8
    }
    ExcludeSimpleHostnames : 1
    HTTPEnable : 0
    HTTPSEnable : 1
    HTTPSProxy : 127.0.0.1
    HTTPSPort : 7897
  }`)).toEqual({ http: undefined, https: '127.0.0.1:7897', bypass: ['*.local', '10.0.0.0/8', '<local>'] });
  expect(settings.windowsProxy(`
    ProxyEnable    REG_DWORD    0x1
    ProxyServer    REG_SZ    http=one:80;https=two:81
    ProxyOverride    REG_SZ    *.local;<local>
  `)).toEqual({ http: 'one:80', https: 'two:81', bypass: ['*.local', '<local>'] });
  expect(settings.windowsProxy('ProxyEnable REG_DWORD 0x0\nProxyServer REG_SZ proxy:80')).toEqual({ bypass: [] });
  expect(settings.gnomeProxy(`org.gnome.system.proxy mode 'manual'
org.gnome.system.proxy.http host '::1'
org.gnome.system.proxy.http port 8080
org.gnome.system.proxy use-same-proxy true
org.gnome.system.proxy ignore-hosts ['localhost', '192.168.0.0/16']`))
    .toEqual({ http: '[::1]:8080', https: '[::1]:8080', bypass: ['localhost', '192.168.0.0/16'] });
});

it('prefers protocol-specific and lowercase proxy variables on Linux', () => {
  expect(settings.environmentProxy({})).toBeUndefined();
  expect(settings.environmentProxy({ HTTP_PROXY: 'one:80' })).toEqual({ http: 'one:80', https: 'one:80', bypass: [] });
  expect(settings.environmentProxy({
    ALL_PROXY: 'one:80',
    HTTPS_PROXY: 'two:80',
    https_proxy: 'three:80',
    NO_PROXY: '.internal.test, 10.0.0.0/8',
  })).toEqual({ http: 'one:80', https: 'three:80', bypass: ['.internal.test', '10.0.0.0/8'] });
});

it('bypasses loopback and matches only the configured exceptions', async () => {
  const read = vi.spyOn(settings, 'readProxySettings').mockResolvedValue({
    http: 'proxy:8000',
    https: 'https://proxy:8443',
    bypass: ['<local>', '*.local', '.internal.test', 'models.invalid:443', '10.0.0.0/8', '[2001:db8::1]:443'],
  });
  const signal = AbortSignal.timeout(2000);
  const resolve = (url: string) => systemProxyFor(new URL(url), signal);
  for (const host of ['localhost', 'test.localhost', '127.0.0.2', '[::1]', '[::ffff:127.0.0.1]']) {
    expect(await resolve(`https://${host}`)).toBeUndefined();
  }
  expect(read).not.toHaveBeenCalled();
  for (const host of ['dev', 'host.local', 'internal.test', 'one.internal.test', 'models.invalid', '10.0.5.6', '[2001:db8::1]']) {
    expect(await resolve(`https://${host}`)).toBeUndefined();
  }
  await expect(resolve('http://models.invalid')).resolves.toMatchObject({ href: 'http://proxy:8000/' });
  await expect(resolve('https://models.invalid:8443')).resolves.toMatchObject({ href: 'https://proxy:8443/' });
  await expect(resolve('https://notinternal.test')).resolves.toMatchObject({ host: 'proxy:8443' });
  read.mockResolvedValue({ bypass: [] });
  expect(await resolve('https://example.org')).toBeUndefined();
});

it('uses one proxy per paginated preview or saved lookup and honors live changes', async () => {
  const { core, close } = await openTestApp();
  onTestFinished(close);
  const requests: Array<[string | undefined, string | string[] | undefined]> = [];
  const http = await listen(createServer((req, res) => {
    requests.push([req.url, req.headers['x-goog-api-key']]);
    res.end(JSON.stringify(req.url?.includes('pageToken=')
      ? { models: [{ name: 'models/two' }] }
      : { models: [{ name: 'models/one' }], nextPageToken: 'next' }));
  }));
  const read = vi.spyOn(settings, 'readProxySettings').mockResolvedValue({ http, bypass: [] });
  const draft = { protocol: 'google', baseUrl: 'http://models.invalid/v1', apiKey: 'test-key' } as const;
  const { id } = await core.providers.create(providerInput.parse({ ...draft, name: 'Test' }));
  const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Offline'));
  expect(await core.providers.models(id)).toMatchObject({ remoteAvailable: false });
  expect(read).not.toHaveBeenCalled();
  await core.settings.set({ key: systemProxy, value: 'on' });
  const result = { remoteAvailable: true, models: [{ modelId: 'one' }, { modelId: 'two' }] };
  expect(await core.providers.previewModels(draft)).toMatchObject(result);
  expect(await core.providers.models(id)).toMatchObject(result);
  expect(await core.providers.hasModel(id, 'one')).toBe(true);
  expect(read).toHaveBeenCalledTimes(2);
  const pages = [['http://models.invalid/v1/models', 'test-key'], ['http://models.invalid/v1/models?pageToken=next', 'test-key']];
  expect(requests).toEqual([...pages, ...pages]);
  const local = await listen(createServer((_req, res) => res.end('{"models":[]}')));
  expect(await core.providers.previewModels({ ...draft, baseUrl: local })).toEqual({ remoteAvailable: true, models: [] });
  expect(read).toHaveBeenCalledTimes(2);
  await core.settings.reset(systemProxy);
  fetch.mockRejectedValueOnce(new Error('Offline'));
  expect(await core.providers.hasModel(id, 'one')).toBe(false);
  expect(read).toHaveBeenCalledTimes(2);
  expect(requests).toHaveLength(4);
});

it('does not retry directly when the proxy rejects an HTTPS tunnel', async () => {
  const { core, close } = await openTestApp();
  onTestFinished(close);
  const proxy = createServer();
  const tunnels: Array<string | undefined> = [];
  proxy.on('connect', (request, socket) => {
    tunnels.push(request.url);
    socket.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n');
  });
  const https = await listen(proxy);
  vi.spyOn(settings, 'readProxySettings').mockResolvedValue({ https, bypass: [] });
  await core.settings.set({ key: systemProxy, value: 'on' });
  const fetch = vi.spyOn(globalThis, 'fetch');
  expect(await core.providers.previewModels({ protocol: 'google', baseUrl: 'https://models.invalid/v1' }))
    .toEqual({ models: [], remoteAvailable: false });
  expect(tunnels).toEqual(['models.invalid:443']);
  expect(fetch).toHaveBeenCalledOnce();
});
