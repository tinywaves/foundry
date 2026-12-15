import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { ensureServer, serverURL } from '@foundry/runtime';
import { app, BrowserWindow, dialog, nativeTheme } from 'electron';

app.setName('Foundry');
app.on('window-all-closed', () => app.quit());

function iconPath(isDark: boolean) {
  const name = process.platform === 'darwin' ? 'mac' : 'icon';
  return path.join(import.meta.dirname, 'icons', `${name}${isDark ? '-dark' : '-light'}.png`);
}

async function start() {
  const devPort = process.env.FOUNDRY_DEV_WEB_PORT;
  const url = serverURL(devPort);
  if (!devPort) {
    await ensureServer(url);
  }
  const hasNativeIcon = process.platform === 'darwin'
    && app.isPackaged
    && existsSync(path.join(process.resourcesPath, 'Assets.car'));
  const icon = hasNativeIcon ? undefined : iconPath(nativeTheme.shouldUseDarkColors);
  if (icon) {
    app.dock?.setIcon(icon);
  }
  const window = new BrowserWindow({
    icon,
    ...(process.platform === 'darwin' && {
      titleBarStyle: 'hidden',
      trafficLightPosition: { x: 14, y: 17 },
    }),
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(import.meta.dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  window.webContents.ipc.handle('foundry:preferred-languages', (event) => {
    const frame = event.senderFrame;
    return frame && frame === window.webContents.mainFrame && frame.origin === url
      ? app.getPreferredSystemLanguages()
      : [];
  });
  window.webContents.ipc.on('foundry:set-theme', (event, mode: unknown, isSystem: unknown) => {
    const frame = event.senderFrame;
    if (!frame || frame !== window.webContents.mainFrame || frame.origin !== url) {
      return;
    }
    if (mode !== 'light' && mode !== 'dark') {
      return;
    }
    if (hasNativeIcon && isSystem === true) {
      // @ts-expect-error Electron's DockSetIcon accepts null to restore the bundle icon.
      app.dock?.setIcon(null);
      return;
    }
    const file = iconPath(mode === 'dark');
    if (process.platform === 'darwin') {
      app.dock?.setIcon(file);
    } else {
      window.setIcon(file);
    }
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, target) => {
    if (new URL(target).origin !== url) {
      event.preventDefault();
    }
  });
  await window.loadURL(url);
  if (devPort) {
    process.send?.('ready');
  }
}
app.once('ready', async () => {
  try {
    await start();
  } catch (error) {
    dialog.showErrorBox('Foundry startup failed', String(error));
    app.exit(1);
  }
});
