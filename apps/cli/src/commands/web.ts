import type { Logger } from '@foundry/logging/node';
import { serverURL } from '@foundry/runtime';
import { defineCommand } from 'citty';
import open from 'open';
import { runOperation } from '../lib/operation';
import { port } from '../lib/args';

export function web(start: (url: string, logger: Logger) => Promise<string>) {
  return defineCommand({
    meta: { description: 'Start or reuse the local Web UI' },
    args: { port, open: { type: 'boolean', default: true, description: 'Open the browser' } },
    async run({ args }) {
      await runOperation(async (logger) => {
        const url = await start(serverURL(args.port), logger);
        console.log(url);
        if (args.open) {
          await open(url);
        }
      });
    },
  });
}
