import { serverURL } from '@foundry/runtime';
import { defineCommand } from 'citty';
import open from 'open';
import { port } from '../lib/args';

export function web(start: (url: string) => Promise<string>) {
  return defineCommand({
    meta: { description: 'Start or reuse the local Web UI' },
    args: { port, open: { type: 'boolean', default: true, description: 'Open the browser' } },
    async run({ args }) {
      const url = await start(serverURL(args.port));
      console.log(url);
      if (args.open) {
        await open(url);
      }
    },
  });
}
