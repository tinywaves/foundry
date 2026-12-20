import type { OpenTarget } from '@foundry/contracts';
import { openPath } from '../infra/open-path';
import { currentLogFile } from '../infra/server-log';
import type { ServerOptions } from './server';

export function createOpenService({ root, logs }: Pick<ServerOptions, 'root' | 'logs'>) {
  const targets = {
    'data-directory': () => openPath(root, 'directory'),
    'server-log': async () => openPath(await currentLogFile(logs), 'file'),
  } satisfies Record<OpenTarget, () => Promise<void>>;

  return async (target: OpenTarget) => {
    await targets[target]();
    return { opened: target };
  };
}
