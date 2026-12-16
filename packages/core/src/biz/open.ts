import type { OpenTarget } from '@foundry/contracts';
import { openPath } from '../infra/open-path';
import type { ServerOptions } from './server';

export function createOpenService({ root, logFile }: Pick<ServerOptions, 'root' | 'logFile'>) {
  const targets = {
    'data-directory': () => openPath(root, 'directory'),
    'server-log': () => openPath(logFile, 'file'),
  } satisfies Record<OpenTarget, () => Promise<void>>;

  return async (target: OpenTarget) => {
    await targets[target]();
    return { opened: target };
  };
}
