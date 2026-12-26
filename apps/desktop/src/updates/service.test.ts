import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import type { TestContext } from 'vitest';
import { createLogger } from '@foundry/logging/node';
import { macBuildVersion } from '../../../../scripts/release-info';
import type { UpdateState } from '../../../desktop-updates';
import { findUpdate, installerSuffix } from './releases';
import type { RequestUpdate } from './releases';
import { createUpdates } from './service';

const suffix = 'mac-arm64.dmg';
const current = '12.0.0-beta.9';
const target = '12.0.0-beta.10';
const filename = `Foundry-${target}-${suffix}`;
const contents = 'installer';
const checksum = createHash('sha256').update(contents).digest('hex');

function release(version: string) {
  return {
    tag_name: `v${version}`,
    draft: false,
    prerelease: version.includes('-'),
    assets: [
      { name: `Foundry-${version}-${suffix}`, size: contents.length },
      { name: `Foundry-${version}-${suffix}.sig`, size: 89 },
      { name: 'SHA256SUMS', size: 500 },
    ],
  };
}

it('selects only published, newer stable and opted-in beta installers for this platform', async () => {
  const latest = release('11.0.0');
  const releases = [
    release(current),
    release(target),
    { ...release('12.0.1'), draft: true },
    release('12.0.0-rc.1'),
    release('13.0.0-alpha.1'),
    { ...release('12.0.2'), assets: [] },
    latest,
  ];
  const request = vi.fn<RequestUpdate>((url) => Promise.resolve(Response.json(url.endsWith('/latest') ? latest : releases)));
  const check = (shouldIncludeBeta: boolean) => findUpdate(request, new AbortController().signal, current, suffix, shouldIncludeBeta);
  expect(await check(false)).toBeUndefined();
  expect(await check(true)).toMatchObject({ version: target });
  releases.push(release('12.0.0'));
  expect(await check(true)).toMatchObject({ version: '12.0.0' });
  expect(await findUpdate(request, new AbortController().signal, '12.0.0', suffix, true)).toBeUndefined();
  expect(installerSuffix('darwin', 'arm64', false)).toBe(suffix);
  expect(installerSuffix('darwin', 'x64', false)).toBe('mac-x64.dmg');
  expect(installerSuffix('win32', 'x64', false)).toBe('win-x64.exe');
  expect(installerSuffix('linux', 'x64', false)).toBe('linux-x64.deb');
  expect(installerSuffix('linux', 'x64', true)).toBe('linux-x64.AppImage');
  expect(installerSuffix('linux', 'arm64', false)).toBe('');
});

type Install = NonNullable<Parameters<typeof createUpdates>[0]['install']>;

async function setup({ onTestFinished }: TestContext, install?: Install) {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-test-'));
  const states: UpdateState[] = [];
  const reveal = vi.fn<(file: string) => void>();
  const request = vi.fn<RequestUpdate>((url) => {
    if (url.endsWith('/SHA256SUMS')) {
      return Promise.resolve(new Response(`${checksum}  ${filename}\n`));
    }
    if (url.endsWith(filename)) {
      return Promise.resolve(new Response(contents));
    }
    return Promise.resolve(Response.json(url.endsWith('/latest') ? release('11.0.0') : [release(target)]));
  });
  const transport = vi.fn(() => request);
  const log = vi.fn();
  const updates = createUpdates({
    install,
    logger: { ...createLogger(directory, 'desktop'), log },
    current,
    directory,
    suffix,
    reveal,
    request: transport,
    publish(state) {
      states.push(state);
    },
  });
  onTestFinished(async () => {
    updates.stop();
    vi.useRealTimers();
    await rm(directory, { force: true, recursive: true });
  });
  return { updates, states, reveal, request, transport, directory, log };
}

it('checks once at startup, deduplicates requests, checks hourly and catches up on resume', async (context) => {
  const { updates, request, transport } = await setup(context);
  vi.useFakeTimers();
  updates.configure(false, false);
  updates.configure(false, false);
  await updates.check();
  await vi.advanceTimersByTimeAsync(0);
  expect(request).toHaveBeenCalledTimes(1);
  expect(updates.state.status).toBe('idle');
  const hour = 3_600_000;
  await vi.advanceTimersByTimeAsync(hour - 1);
  updates.resume();
  expect(request).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(request).toHaveBeenCalledTimes(2);
  vi.setSystemTime(Date.now() + hour);
  updates.resume();
  await vi.advanceTimersByTimeAsync(0);
  expect(request).toHaveBeenCalledTimes(3);
  updates.configure(true, true);
  await vi.advanceTimersByTimeAsync(0);
  expect(transport).toHaveBeenLastCalledWith(true);
  expect(updates.state).toMatchObject({ status: 'available', version: target });
  updates.stop();
  await vi.advanceTimersByTimeAsync(hour);
  expect(request).toHaveBeenCalledTimes(4);
});

it('ignores stale beta requests and recovers after a check failure', async (context) => {
  const { updates, request, log } = await setup(context);
  const stale = Promise.withResolvers<Response>();
  request.mockReturnValueOnce(stale.promise).mockResolvedValueOnce(new Response(null, { status: 503 }));
  updates.configure(true, false);
  updates.configure(false, false);
  await vi.waitFor(() => expect(log).toHaveBeenCalledWith('update.check.failed', expect.any(Object), expect.any(Error)));
  expect(updates.state.status).toBe('idle');
  expect(request.mock.calls[0][1].aborted).toBe(true);
  stale.resolve(Response.json([release(target)]));
  await updates.check();
  expect(updates.state.status).toBe('idle');
});

it('checks silently without clearing the previous offer or starting a download', async (context) => {
  const { updates, states, request, reveal, log } = await setup(context);
  updates.configure(true, false);
  await vi.waitFor(() => expect(updates.state.status).toBe('available'));
  const previous = updates.state;
  const pending = Promise.withResolvers<Response>();
  request.mockReturnValueOnce(pending.promise);
  const manual = updates.check();
  await updates.check();
  expect(request).toHaveBeenCalledTimes(2);
  expect(updates.state).toBe(previous);
  pending.resolve(new Response(null, { status: 503 }));
  await manual;
  expect(log).toHaveBeenCalledWith('update.check.failed', expect.any(Object), expect.any(Error));
  expect(states).toEqual([previous]);
  request.mockResolvedValueOnce(Response.json([release('12.0.0')]));
  await updates.check();
  expect(updates.state).toMatchObject({ status: 'available', version: '12.0.0' });
  request.mockResolvedValueOnce(Response.json([]));
  await updates.check();
  expect(updates.state.status).toBe('idle');
  expect(reveal).not.toHaveBeenCalled();
  expect(request.mock.calls.every(([url]) => url.includes('api.github.com'))).toBe(true);
});

it('reveals a fresh verified file from the same icon on builds without Sparkle', async (context) => {
  const { updates, states, reveal } = await setup(context);
  updates.configure(true, false);
  await vi.waitFor(() => expect(updates.state.status).toBe('available'));
  expect(updates.state).toMatchObject({ canInstall: false });
  await updates.install(current);
  expect(reveal).not.toHaveBeenCalled();
  await updates.install(target);
  expect(states.map(({ status }) => status)).toEqual(['available', 'updating', 'updating', 'available']);
  const [file] = reveal.mock.calls[0];
  expect(path.basename(file)).toBe(filename);
  expect(await readFile(file, 'utf8')).toBe(contents);
  await writeFile(file, 'changed');
  await updates.install(target);
  expect(reveal).toHaveBeenCalledTimes(2);
  const [fresh] = reveal.mock.calls[1];
  expect(fresh).not.toBe(file);
  expect(await readFile(fresh, 'utf8')).toBe(contents);
});

it('cancels in-flight work, rejects corrupt or incomplete downloads and cleans partial files', async (context) => {
  const { updates, request, directory, reveal } = await setup(context);
  updates.configure(true, false);
  await vi.waitFor(() => expect(updates.state.status).toBe('available'));
  const pending = Promise.withResolvers<Response>();
  request.mockReturnValueOnce(pending.promise);
  const download = updates.install(target);
  await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  await updates.check();
  expect(request).toHaveBeenCalledTimes(2);
  updates.cancel();
  pending.reject(new Error('Cancelled'));
  await download;
  expect(updates.state.status).toBe('available');
  for (const body of ['short', 'corrupted', 'too many bytes']) {
    request.mockResolvedValueOnce(new Response(`${checksum}  ${filename}`)).mockResolvedValueOnce(new Response(body));
    await updates.install(target);
    expect(updates.state.status).toBe('available');
    expect(reveal).not.toHaveBeenCalled();
    expect(await readdir(directory)).toEqual([]);
  }
  await updates.install(target);
  expect(reveal).toHaveBeenCalledOnce();
  expect(updates.state.status).toBe('available');
});

it('uses the public GitHub release feed and installer size when the API is rate limited', async () => {
  const stable = '<meta property="og:url" content="/tinywaves/foundry/releases/tag/v11.10.0" />';
  const request = vi.fn<RequestUpdate>((url) => {
    if (url.includes('api.github.com')) {
      return Promise.resolve(new Response(null, { status: 403 }));
    }
    if (url.endsWith('/latest')) {
      return Promise.resolve(new Response(stable));
    }
    if (url.endsWith('.atom')) {
      return Promise.resolve(new Response(`<entry><id>tag:github.com,2008:Repository/1/v${target}</id></entry>`));
    }
    return Promise.resolve(new Response(null, { headers: { 'Content-Length': '1000' } }));
  });
  const { signal } = new AbortController();
  expect(await findUpdate(request, signal, current, suffix, false)).toBeUndefined();
  expect(await findUpdate(request, signal, current, suffix, true)).toEqual({ version: target, size: 1000 });
  expect(request).toHaveBeenLastCalledWith(`https://github.com/tinywaves/foundry/releases/download/v${target}/${filename}`, signal, 'HEAD');
});

it('keeps Sparkle build numbers ordered across beta and stable releases', () => {
  expect(macBuildVersion(current)).toBe('12.0.0b9');
  expect(macBuildVersion(target)).toBe('12.0.0b10');
  expect(macBuildVersion('12.0.0')).toBe('12.0.0');
});

it('discards previous installers and starts each one-click attempt with a fresh download', async (context) => {
  const error = new Error('Extraction failed');
  const install = vi.fn<Install>().mockRejectedValue(error);
  const { updates, states, reveal, request, directory, log } = await setup(context, install);
  updates.configure(true, false);
  await vi.waitFor(() => expect(updates.state.status).toBe('available'));
  expect(updates.state).toMatchObject({ canInstall: true });
  await updates.install(current);
  expect(request).toHaveBeenCalledOnce();
  request.mockResolvedValueOnce(new Response('missing', { status: 404 }));
  await updates.install(target);
  expect(install).not.toHaveBeenCalled();
  expect(updates.state.status).toBe('available');
  expect(await readdir(directory)).toEqual([]);

  const calls = request.mock.calls.length;
  for (let retry = 1; retry <= 2; retry++) {
    await updates.install(target);
    expect(request).toHaveBeenCalledTimes(calls + retry * 2);
    expect(install).toHaveBeenCalledTimes(retry);
    expect(install.mock.calls[retry - 1][1]).toMatchObject({ version: target });
    expect(await readdir(directory)).toEqual([]);
    expect(updates.state).toMatchObject({ status: 'available', version: target, canInstall: true });
    expect(states.slice(-3).map(({ status }) => status)).toEqual(['updating', 'updating', 'available']);
    expect(states.at(-3)).toMatchObject({ received: 0 });
    expect(log).toHaveBeenCalledWith('update.failed', expect.objectContaining({ targetVersion: target }), error);
  }
  expect(new Set(install.mock.calls.map(([file]) => file)).size).toBe(2);
  expect(reveal).not.toHaveBeenCalled();
});

it('rejects a cancelled handoff and waits for cleanup before retrying', async (context) => {
  const extraction = Promise.withResolvers<undefined>();
  const install = vi.fn<Install>();
  const approvals: boolean[] = [];
  let archive: string | undefined;
  let handoff: UpdateState | undefined;
  const { updates, request, directory } = await setup(context, install);
  install
    .mockImplementationOnce(async (_file, _target, _request, _signal, canRelaunch) => {
      await extraction.promise;
      approvals.push(await canRelaunch());
      throw new Error('Cancelled');
    })
    .mockImplementationOnce(async (file, _target, _request, _signal, canRelaunch) => {
      archive = await readFile(file, 'utf8');
      approvals.push(await canRelaunch());
      updates.cancel();
      handoff = updates.state;
      throw new Error('Could not relaunch');
    });
  updates.configure(true, false);
  await vi.waitFor(() => expect(updates.state.status).toBe('available'));
  const first = updates.install(target);
  await vi.waitFor(() => expect(install).toHaveBeenCalledOnce());
  expect(updates.state).toMatchObject({ status: 'updating', received: contents.length });
  updates.cancel();
  expect(updates.state.status).toBe('available');
  const retry = updates.install(target);
  await updates.install(target);
  expect(updates.state).toMatchObject({ status: 'updating', received: 0 });
  expect(request).toHaveBeenCalledTimes(3);
  extraction.resolve(undefined);
  await Promise.all([first, retry]);
  expect(approvals).toEqual([false, true]);
  expect(archive).toBe(contents);
  expect(handoff).toMatchObject({ status: 'updating', canCancel: false });
  expect(request).toHaveBeenCalledTimes(5);
  expect(updates.state.status).toBe('available');
  expect(await readdir(directory)).toEqual([]);
});

it('offers only signed assets when the app bundles Sparkle', async () => {
  const unsigned = release('12.0.0');
  unsigned.assets = unsigned.assets.filter(({ name }) => !name.endsWith('.sig'));
  const request: RequestUpdate = () => Promise.resolve(Response.json([unsigned, release(target)]));
  const { signal } = new AbortController();
  expect(await findUpdate(request, signal, current, suffix, true, true)).toMatchObject({ version: target });
  expect(await findUpdate(request, signal, current, suffix, true, false)).toMatchObject({ version: '12.0.0' });
});
