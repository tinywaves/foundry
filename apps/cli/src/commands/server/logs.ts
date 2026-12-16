import { createClient } from '@foundry/client';
import { serverURL } from '@foundry/runtime';
import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import { failure, output } from '../../lib/output';

export const logs = defineCommand({
  meta: { description: 'Show recent server log entries, newest first' },
  args: common,
  async run({ args }) {
    try {
      const data = await createClient(serverURL(args.port)).server.logs();
      const lines = data.map(({ time, level, message, key }) =>
        [new Date(time).toISOString(), level.toUpperCase(), message, key].filter(Boolean).join(' '),
      );
      output(data, args.json, lines.join('\n') || 'No recent server logs.');
    } catch (error) {
      failure(error, args.json, 'SERVER_LOGS_FAILED');
    }
  },
});
