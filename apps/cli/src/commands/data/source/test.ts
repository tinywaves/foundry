import { cloudflareD1Name } from '@foundry/contracts';
import { defineCommand } from 'citty';
import { common } from '../../../lib/args';
import { failure } from '../../../lib/output';
import { file, id } from '../../../lib/sources';
import type { RunSource } from '../../../lib/sources';

export function test(run: RunSource) {
  return defineCommand({
    meta: { name: 'test', description: `Check a saved source by ID or a ${cloudflareD1Name} configuration via --file` },
    args: {
      ...common,
      id: { ...id, required: false },
      file: { ...file, required: false },
    },
    run: ({ args }) => {
      const hasFile = args.file !== undefined;
      if (args._.length !== (hasFile ? 0 : 1) || (hasFile && !args.file)) {
        failure(new Error('Provide either a saved source ID or --file <path|->'), args.json, 'INVALID_SOURCE');
        return;
      }
      return run(hasFile ? 'test-config' : 'test', args);
    },
  });
}
