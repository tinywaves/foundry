import type { Core } from '@foundry/core';
import type { Context } from 'hono';
import { streamSSE } from 'hono/streaming';

export function eventStream(c: Context, core: Core) {
  return streamSSE(c, async (stream) => {
    const unsubscribe = core.subscribe((event) => {
      if (!stream.aborted) {
        void stream.writeSSE({ data: JSON.stringify(event) });
      }
    });
    const disconnected = new Promise<void>((resolve) => stream.onAbort(resolve));
    try {
      await stream.write(': connected\n\n');
      await disconnected;
    } finally {
      unsubscribe();
    }
  });
}
