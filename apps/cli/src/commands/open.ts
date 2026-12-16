import { ApiError, createClient } from '@foundry/client';
import { openTarget } from '@foundry/contracts';
import { serverURL } from '@foundry/runtime';
import { defineCommand } from 'citty';
import { common } from '../lib/args';
import { failure, output } from '../lib/output';

export const open = defineCommand({
  meta: { description: 'Open a file or directory on the running Foundry server' },
  args: {
    ...common,
    target: { type: 'positional', description: openTarget.options.join(' or ') },
  },
  async run({ args }) {
    try {
      const target = openTarget.safeParse(args.target);
      if (!target.success) {
        throw new ApiError('INVALID_TARGET', `Expected ${openTarget.options.join(' or ')}`);
      }
      const data = await createClient(serverURL(args.port)).open(target.data);
      output(data, args.json, `Opened ${data.opened}`);
    } catch (error) {
      failure(error, args.json, 'OPEN_FAILED');
    }
  },
});
