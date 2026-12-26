import process from 'node:process';
import { fork } from 'node:child_process';
import { configureDevelopment } from '../packages/runtime/src';
import { startWeb } from './web';

configureDevelopment();
const mode = process.argv[2];
const url = await startWeb({ shouldOpen: mode === 'all' });
if (mode === 'desktop' || mode === 'all') {
  const desktop = fork(new URL('desktop.ts', import.meta.url), [], {
    execArgv: ['--import', 'tsx'],
    env: { ...process.env, FOUNDRY_DEV_WEB_PORT: new URL(url).port },
  });
  desktop.once('exit', (code) => process.exit(code ?? 1));
}
