import type { Core } from '@foundry/core';
import type { Context } from 'hono';
import { streamSSE } from 'hono/streaming';
import { elapsed } from '@foundry/logging';
import type { Logger } from '@foundry/logging/node';

export function eventStream(c: Context, core: Core, logger?: Logger) {
  return streamSSE(c, async (stream) => {
    const start = performance.now();
    const connectionId = logger?.current().requestId;
    logger?.log('stream.opened', { connectionId });
    const unsubscribe = core.subscribe((event) => {
      if (stream.aborted) {
        return;
      }

      logger?.log('stream.sending', { connectionId });
      void stream.writeSSE({ data: JSON.stringify(event) }).catch((error: unknown) => {
        logger?.log('stream.failed', { connectionId }, error);
      });
    });
    const disconnected = new Promise<void>((resolve) => stream.onAbort(resolve));
    try {
      await stream.write(': connected\n\n');
      await disconnected;
    } finally {
      unsubscribe();
      logger?.log('stream.closed', { connectionId, durationMs: elapsed(start) });
    }
  });
}
