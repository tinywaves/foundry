import { createClient } from '@foundry/client';
import { serverURL } from '@foundry/runtime';
import { defineCommand } from 'citty';
import { common } from '../lib/args';
import { failure, output } from '../lib/output';

export const ping = defineCommand({
  meta: { description: 'Check connectivity to a running Foundry server' },
  args: common,
  async run({ args }) {
    try {
      const url = serverURL(args.port);
      const data = await createClient(url).ping();
      output(data, args.json, `Connected to Foundry at ${url}`);
    } catch (error) {
      failure(error, args.json, 'PING_FAILED');
    }
  },
});
