import { ensureServer } from '@foundry/runtime';
import { runCli } from './command';

await runCli(async (url, logger) => {
  await ensureServer(url, { logger });
  return url;
});
