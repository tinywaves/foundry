import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import type { Installer, UpdateState } from '../../../desktop-updates';
import { downloadInstaller } from './download';
import { findUpdate } from './releases';
import type { RequestUpdate } from './releases';

const hour = 60 * 60 * 1000;

interface Options {
  current: string;
  suffix: string;
  directory: string;
  request: (shouldUseProxy: boolean) => RequestUpdate;
  publish: (state: UpdateState) => void;
  reveal: (file: string) => void;
  install?: (
    file: string,
    target: Installer,
    request: RequestUpdate,
    signal: AbortSignal,
    canRelaunch: () => Promise<boolean>,
  ) => Promise<void>;
  log: (event: string, error?: unknown) => void;
}

export function createUpdates(options: Options) {
  let shouldIncludeBeta: boolean | undefined;
  let shouldUseProxy = false;
  let state: UpdateState = { status: 'idle' };
  let active: AbortController | undefined;
  let staging: string | undefined;
  let pending: Promise<void> | undefined;
  let lastCheck = 0;
  let timer: ReturnType<typeof setInterval> | undefined;

  function publish(next: UpdateState) {
    if (next.status !== state.status) {
      options.log('version' in next ? `${next.status} ${next.version}` : next.status);
    }
    state = next;
    options.publish(state);
  }

  function offer(target?: Installer) {
    publish(target
      ? { status: 'available', version: target.version, size: target.size, canInstall: Boolean(options.install) }
      : { status: 'idle' });
  }

  async function check() {
    if (shouldIncludeBeta === undefined || active) {
      return;
    }
    options.log(`Checking for updates from ${options.current}`);
    lastCheck = Date.now();
    clearInterval(timer);
    timer = setInterval(() => void check(), hour);
    active = new AbortController();
    const { signal } = active;
    try {
      const update = await findUpdate(
        options.request(shouldUseProxy),
        AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
        options.current,
        options.suffix,
        shouldIncludeBeta,
        Boolean(options.install),
      );
      if (!signal.aborted) {
        offer(update);
      }
    } catch (error) {
      if (!signal.aborted) {
        options.log('Check failed', error);
      }
    } finally {
      if (!signal.aborted) {
        active = undefined;
      }
    }
  }

  function stop() {
    active?.abort();
    active = undefined;
    clearInterval(timer);
  }

  function configure(isBetaEnabled: boolean, isProxyEnabled: boolean) {
    const hasChanged = shouldIncludeBeta !== isBetaEnabled;
    const shouldRetry = isProxyEnabled !== shouldUseProxy && state.status === 'idle';
    shouldUseProxy = isProxyEnabled;
    shouldIncludeBeta = isBetaEnabled;
    if ((!hasChanged && !shouldRetry) || (state.status === 'updating' && !state.canCancel)) {
      return;
    }

    stop();
    if (state.status === 'updating' || (!isBetaEnabled && state.status === 'available' && state.version.includes('-beta.'))) {
      offer();
    }
    void check();
  }

  async function clearStaging() {
    if (!staging) {
      return;
    }
    const folder = staging;
    await rm(folder, { recursive: true, force: true });
    if (staging === folder) {
      staging = undefined;
    }
  }

  async function install(version: string) {
    if (state.status !== 'available' || state.version !== version) {
      return;
    }

    // A cancelled attempt may still be unwinding a stream or a Sparkle session.
    const previous = pending;
    const attempt = Promise.withResolvers<undefined>();
    pending = attempt.promise;
    active?.abort();
    active = new AbortController();
    const { signal } = active;
    const target: Installer = { version, size: state.size };
    const progress = (received: number) => {
      if (!signal.aborted) {
        publish({ ...target, status: 'updating', received, canCancel: true });
      }
    };
    progress(0);
    try {
      await previous;
      signal.throwIfAborted();
      await clearStaging();
      staging = await mkdtemp(path.join(options.directory, 'foundry-update-'));
      signal.throwIfAborted();
      const request = options.request(shouldUseProxy);
      const file = await downloadInstaller(
        request,
        AbortSignal.any([signal, AbortSignal.timeout(30 * 60_000)]),
        staging,
        options.suffix,
        target,
        progress,
        () => options.log(`Checking checksum for ${version}`),
      );
      signal.throwIfAborted();
      if (!options.install) {
        options.log(`Revealing verified installer for ${version}`);
        options.reveal(file);
        offer(target);
        return;
      }
      options.log(`Starting Sparkle for ${version}`);
      await options.install(file, target, request, signal, async () => {
        // Sparkle has its own verified copy. Stop accepting cancellation
        // only when we authorize the helper to quit and replace the app.
        await clearStaging();
        if (signal.aborted || active?.signal !== signal) {
          return false;
        }
        publish({ ...target, status: 'updating', received: target.size, canCancel: false });
        return true;
      });
    } catch (error) {
      try {
        await clearStaging();
      } catch (error_) {
        options.log('Update cleanup failed', error_);
      }
      if (!signal.aborted) {
        options.log('Update failed', error);
        offer(target);
      }
    } finally {
      attempt.resolve(undefined);
      if (pending === attempt.promise) {
        pending = undefined;
      }
      if (!signal.aborted) {
        active = undefined;
        if (!shouldIncludeBeta && version.includes('-beta.')) {
          offer();
          void check();
        }
      }
    }
  }

  function cancel() {
    if (state.status !== 'updating' || !state.canCancel) {
      return;
    }
    options.log('Update cancelled');
    active?.abort();
    active = undefined;
    offer(state);
  }

  return {
    get state() {
      return state;
    },
    configure,
    check,
    install,
    cancel,
    resume: () => {
      if (Date.now() - lastCheck >= hour) {
        void check();
      }
    },
    stop,
  };
}
