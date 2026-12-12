import { ensureServer } from '@foundry/runtime';
import { runCli } from './command';

await runCli(async (url) => {
  await ensureServer(url);
  return url;
});
