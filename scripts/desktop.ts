import process from 'node:process';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'tsdown';

const cwd = fileURLToPath(new URL('../apps/desktop/', import.meta.url));
const electron: string = createRequire(new URL('../apps/desktop/package.json', import.meta.url))('electron');
process.once('disconnect', () => process.exit(0));
process.once('SIGINT', () => process.exit(130));
process.once('SIGTERM', () => process.exit(143));
const builds = new Map<string, AbortSignal>();
await build({
  cwd,
  outDir: 'node_modules/.foundry-dev',
  watch: true,
  onSuccess({ format }, buildSignal) {
    builds.set(format, buildSignal);
    const main = builds.get('es');
    const preload = builds.get('cjs');
    if (!main || !preload || main.aborted || preload.aborted) {
      return;
    }
    const signal = AbortSignal.any([main, preload]);
    const child = spawn(electron, ['node_modules/.foundry-dev/main.mjs'], {
      cwd,
      stdio: ['inherit', 'inherit', 'inherit', 'ipc'],
    });
    let isReady = false;
    child.once('message', (message) => {
      isReady = message === 'ready';
    });
    const stop = () => {
      // Electron can ignore termination while its development window is starting.
      child.kill(isReady ? 'SIGTERM' : 'SIGKILL');
    };
    process.once('exit', stop);
    signal.addEventListener('abort', stop, { once: true });
    child.once('exit', (code) => {
      process.off('exit', stop);
      if (!signal.aborted) {
        process.exit(code ?? 1);
      }
    });
  },
});
