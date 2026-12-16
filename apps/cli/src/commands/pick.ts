import { ApiError, createClient } from '@foundry/client';
import { filePickerInput } from '@foundry/contracts';
import { serverURL } from '@foundry/runtime';
import { defineCommand } from 'citty';
import { common } from '../lib/args';
import { failure, output } from '../lib/output';

export const pick = defineCommand({
  meta: { description: 'Choose a path on the running Foundry server' },
  args: {
    ...common,
    kind: { type: 'positional', description: 'file, directory or file-or-directory' },
    extensions: { type: 'string', description: 'Comma-separated file extensions' },
    title: { type: 'string', description: 'Dialog title' },
  },
  async run({ args }) {
    try {
      const parsed = filePickerInput.safeParse({
        kind: args.kind,
        title: args.title,
        extensions: args.extensions?.split(','),
      });
      if (!parsed.success) {
        throw new ApiError('INVALID_PICKER', 'Invalid selection options');
      }
      const result = await createClient(serverURL(args.port)).pick(parsed.data);
      output(result, args.json, result.path ?? 'Cancelled');
    } catch (error) {
      failure(error, args.json, 'FILE_PICKER_FAILED');
    }
  },
});
