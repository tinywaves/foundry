import { createClient } from '@foundry/client';
import { serverURL } from '@foundry/runtime';
import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import { failure, output } from '../../lib/output';

export const info = defineCommand({
  meta: { description: 'Show the server address and data directory' },
  args: common,
  async run({ args }) {
    try {
      const data = await createClient(serverURL(args.port)).server.info();
      output(data, args.json, `Server address: ${data.url}\nData directory: ${data.dataDirectory}`);
    } catch (error) {
      failure(error, args.json, 'SERVER_INFO_FAILED');
    }
  },
});
