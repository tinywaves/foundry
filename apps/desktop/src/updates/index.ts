import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { app, powerMonitor, session, shell } from 'electron';
import type { BrowserWindow } from 'electron';
import { version } from '../../../../package.json';
import { logUpdate, updateLog } from './log';
import { installWithSparkle } from './sparkle';
import { installerSuffix, releasesURL } from './releases';
import { createUpdates } from './service';

export function installUpdates(window: BrowserWindow, origin: string) {
  const contents = window.webContents;
  const suffix = installerSuffix(process.platform, process.arch, Boolean(process.env.APPIMAGE));
  const helper = path.join(process.resourcesPath, '../Helpers/FoundryUpdater');
  const canInstall = process.platform === 'darwin' && app.isPackaged && existsSync(helper);
  const updates = createUpdates({
    log: logUpdate,
    install: canInstall
      ? (file, target, request, signal, canRelaunch) => installWithSparkle(helper, updateLog(), file, target, request, signal, canRelaunch)
      : undefined,
    current: version,
    suffix,
    directory: app.getPath('temp'),
    request: (shouldUseProxy) => async (url, signal, method = 'GET') => {
      const init = { signal, method, credentials: 'omit' as const, cache: 'no-store' as const };
      return shouldUseProxy
        ? session.fromPartition('foundry-updates').fetch(url, init)
        : fetch(url, init);
    },
    publish(state) {
      if (!contents.isDestroyed()) {
        contents.send('foundry:update-state', state);
      }
    },
    reveal: (file) => shell.showItemInFolder(file),
  });
  contents.ipc.on('foundry:update', ({ senderFrame }, command: unknown, value: unknown, proxy: unknown) => {
    if (!senderFrame || senderFrame !== contents.mainFrame || senderFrame.origin !== origin) {
      return;
    }
    switch (command) {
      case 'subscribe': {
        contents.send('foundry:update-state', updates.state);
        break;
      }
      case 'configure': {
        if (typeof value === 'boolean' && typeof proxy === 'boolean') {
          updates.configure(value, proxy);
        }
        break;
      }
      case 'install': {
        if (typeof value === 'string') {
          void updates.install(value);
        }
        break;
      }
      case 'cancel': {
        updates.cancel();
        break;
      }
      case 'notes': {
        if (updates.state.status === 'available' && value === updates.state.version) {
          void shell.openExternal(`${releasesURL}/tag/v${updates.state.version}`);
        }
        break;
      }
    }
  });
  powerMonitor.on('resume', updates.resume);
  window.once('closed', () => {
    powerMonitor.off('resume', updates.resume);
    updates.stop();
  });
  return () => void updates.check();
}
