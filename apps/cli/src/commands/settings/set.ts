import { defineCommand } from 'citty';
import { ApiError } from '@foundry/client';
import { settingChange, definitions } from '@foundry/contracts';
import { common, key } from '../../lib/args';
import { parseKey } from '../../lib/settings';
import type { RunSettings } from '../../lib/settings';

export function set(run: RunSettings) {
  return defineCommand({
    meta: { description: 'Change one setting' },
    args: { ...common, key, value: { type: 'positional', description: 'New value' } },
    run: ({ args }) => run(args, (client) => {
      const name = parseKey(args.key);
      const change = settingChange.safeParse({ key: name, value: args.value });
      if (!change.success) {
        const definition = definitions[name];
        if ('pattern' in definition) {
          throw new ApiError('INVALID_SETTING', definition.description);
        }
        throw new ApiError(
          'INVALID_SETTING',
          'choices' in definition
            ? `Expected one of: ${definition.choices.join(', ')}`
            : 'Expected system or a family from foundry settings fonts.',
        );
      }
      return client.set(change.data);
    }),
  });
}
