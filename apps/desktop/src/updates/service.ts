import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import type { Logger } from '@foundry/logging/node';
import { elapsed } from '@foundry/logging';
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
  logger: Logger;
}

export function createUpdates(options: Options) {
  const { logger } = options;
  let activeTrace = logger.current();
  let shouldIncludeBeta: boolean | undefined;
  let shouldUseProxy = false;
  let state: UpdateState = { status: 'idle' };
  let active: AbortController | undefined;
  let staging: string | undefined;
  let pending: Promise<void> | undefined;
  let lastCheck = 0;
  let timer: ReturnType<typeof setInterval> | undefined;

  function publish(next: UpdateState) {
    state = next;
    options.publish(state);
  }

  function offer(target?: Installer) {
    publish(target
      ? { status: 'available', version: target.version, size: target.size, canInstall: Boolean(options.install) }
      : { status: 'idle' });
  }

  function check() {
    return logger.run({ traceId: randomUUID() }, checkForUpdates);
  }

  async function checkForUpdates() {
    if (shouldIncludeBeta === undefined || active) {
      return;
    }
    activeTrace = logger.current();
    const started = performance.now();
    logger.log('update.checking');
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
        logger.log,
      );
      if (!signal.aborted) {
        logger.log('update.checked', { durationMs: elapsed(started), targetVersion: update?.version, size: update?.size });
        offer(update);
      }
    } catch (error) {
      if (!signal.aborted) {
        logger.log('update.check.failed', { durationMs: elapsed(started) }, error);
      }
    } finally {
      if (!signal.aborted) {
        active = undefined;
      }
    }
  }

  function abort() {
    if (!active) {
      return;
    }

    logger.run(activeTrace, () => logger.log('update.cancelled'));
    active.abort();
    active = undefined;
  }

  function stop() {
    abort();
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
    abort();
    activeTrace = logger.current();
    const started = performance.now();
    active = new AbortController();
    const { signal } = active;
    const target: Installer = { version, size: state.size };
    const fields = { targetVersion: version, size: target.size };
    logger.log('update.downloading', fields);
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
        () => logger.log('update.verifying', fields),
      );
      signal.throwIfAborted();
      if (!options.install) {
        options.reveal(file);
        logger.log('update.revealed', { ...fields, durationMs: elapsed(started) });
        offer(target);
        return;
      }
      logger.log('update.installing', fields);
      await options.install(file, target, request, signal, async () => {
        // Sparkle has its own verified copy. Stop accepting cancellation
        // only when we authorize the helper to quit and replace the app.
        await clearStaging();
        if (signal.aborted || active?.signal !== signal) {
          return false;
        }
        logger.log('update.approved', { ...fields, durationMs: elapsed(started) });
        publish({ ...target, status: 'updating', received: target.size, canCancel: false });
        return true;
      });
    } catch (error) {
      try {
        await clearStaging();
      } catch (error_) {
        logger.log('update.cleanup.failed', fields, error_);
      }
      if (!signal.aborted) {
        logger.log('update.failed', { ...fields, durationMs: elapsed(started) }, error);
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
    abort();
    offer(state);
  }

  return {
    get state() {
      return state;
    },
    configure,
    check,
    install: (version: string) => logger.run({ traceId: randomUUID() }, () => install(version)),
    cancel,
    resume: () => {
      if (Date.now() - lastCheck >= hour) {
        void check();
      }
    },
    stop,
  };
}
