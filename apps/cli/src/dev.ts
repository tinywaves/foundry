import { configureDevelopment } from '@foundry/runtime';
import { runCli } from './command';

configureDevelopment();
await runCli(
  async (url) => {
    const { startWeb } = await import('../../../scripts/web');
    return startWeb(url);
  },
  new URL('../../server/src/dev.ts', import.meta.url),
);
