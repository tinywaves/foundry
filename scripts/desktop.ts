import process from 'node:process';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'tsdown';

const cwd = fileURLToPath(new URL('../apps/desktop/', import.meta.url));

function localElectron() {
  const binary: string = createRequire(path.join(cwd, 'package.json'))('electron');
  if (process.platform !== 'darwin') {
    return binary;
  }

  // Give macOS a real bundle icon without modifying the shared Electron installation.
  const directory = mkdtempSync(path.join(cwd, 'node_modules/.foundry-electron-'));
  process.once('exit', () => rmSync(directory, { recursive: true, force: true }));
  const bundle = path.join(directory, 'Foundry.app');
  const plist = path.join(bundle, 'Contents/Info.plist');
  execFileSync('cp', ['-cR', path.resolve(binary, '../../..'), bundle]);
  execFileSync('plutil', ['-replace', 'CFBundleIdentifier', '-string', 'com.tinywaves.foundry.dev', plist]);
  execFileSync('plutil', ['-replace', 'CFBundleName', '-string', 'Foundry', plist]);
  execFileSync('plutil', ['-replace', 'CFBundleDisplayName', '-string', 'Foundry', plist]);
  copyFileSync(path.join(cwd, 'assets/foundry.icns'), path.join(bundle, 'Contents/Resources/electron.icns'));
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', bundle]);
  return path.join(bundle, 'Contents/MacOS/Electron');
}

process.once('disconnect', () => process.exit(0));
// Keep handling forwarded signals while the temporary bundle is being removed.
process.on('SIGINT', () => process.exit(130));
process.on('SIGTERM', () => process.exit(143));
const electron = localElectron();
if (process.argv[2] === 'start') {
  const child = spawn(electron, ['dist/main.mjs'], { cwd, stdio: 'inherit' });
  const stop = () => {
    child.kill();
  };
  process.prependOnceListener('exit', stop);
  child.once('exit', (code) => {
    process.off('exit', stop);
    process.exit(code ?? 1);
  });
} else {
  await watchDesktop();
}

async function watchDesktop() {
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
      process.prependOnceListener('exit', stop);
      signal.addEventListener('abort', stop, { once: true });
      child.once('exit', (code) => {
        process.off('exit', stop);
        if (!signal.aborted) {
          process.exit(code ?? 1);
        }
      });
    },
  });
}
