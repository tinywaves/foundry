import { configureDevelopment } from '@foundry/runtime';
import { runCli } from './command';

configureDevelopment();
await runCli(
  async (url, logger) => {
    const { startWeb } = await import('../../../scripts/web');
    return startWeb({ api: url, logger });
  },
  new URL('../../server/src/dev.ts', import.meta.url),
);
