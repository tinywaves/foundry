import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import { id, parseId } from '../../lib/providers';
import type { RunProviders } from '../../lib/providers';

export function setEnabled(run: RunProviders, isEnabled: boolean) {
  return defineCommand({
    meta: { description: isEnabled ? 'Enable a provider' : 'Disable a provider' },
    args: { ...common, id },
    run: ({ args }) => run(args, (client) => client.setEnabled(parseId(args.id), isEnabled)),
  });
}
