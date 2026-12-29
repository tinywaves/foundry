import { parseArgs } from 'node:util';
import { failure } from './output';

export const port = { type: 'string', description: 'Local Foundry server port' } as const;
export const common = { port, json: { type: 'boolean', description: 'Print JSON' } } as const;
export const key = { type: 'positional', description: 'module.panel.card.row' } as const;
export const confirm = { type: 'boolean', description: 'Confirm this operation' } as const;

function hasConfirmation(rawArgs: string[], positionalCount: number) {
  // Citty coerces --confirm=0 to true and treats the false in --confirm false as a positional.
  try {
    const { values, positionals } = parseArgs({
      args: rawArgs,
      options: { ...common, confirm: { ...confirm, multiple: true } },
      allowPositionals: true,
    });
    if (values.confirm?.length !== 1 || positionals.length !== positionalCount) {
      return false;
    }
    // An omitted backup path must not turn "--confirm false" into a restore from a file named "false".
    const next = rawArgs.at(rawArgs.indexOf('--confirm') + 1);
    return next === undefined || !(/^(?:true|false|0|1|yes|no|on|off)$/i).test(next.trim());
  } catch {
    return false;
  }
}

export function isConfirmed(rawArgs: string[], json: boolean | undefined, action: string, positionalCount = 1) {
  if (hasConfirmation(rawArgs, positionalCount)) {
    return true;
  }
  failure(new Error(`Pass --confirm to ${action}`), json, 'CONFIRMATION_REQUIRED');
  return false;
}
