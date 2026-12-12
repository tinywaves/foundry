import { runCli } from './command';

await runCli(
  async (url) => {
    const { startWeb } = await import('../../../scripts/web');
    return startWeb(url);
  },
  new URL('../../server/src/dev.ts', import.meta.url),
);
