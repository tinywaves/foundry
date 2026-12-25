import path from 'node:path';
import process from 'node:process';
import { ensureServer, serverURL } from '@foundry/runtime';
import { app, BrowserWindow, dialog } from 'electron';
import { minimumWindowWidth } from '../../window-size';

const minimumContentHeight = 600;

app.setName('Foundry');
app.on('window-all-closed', () => app.quit());

async function start() {
  const devPort = process.env.FOUNDRY_DEV_WEB_PORT;
  const url = serverURL(devPort);
  if (!devPort) {
    await ensureServer(url);
  }
  const window = new BrowserWindow({
    // Center the 14px macOS controls in the shell's 40px title bar.
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hidden', trafficLightPosition: { x: 14, y: 13 } }
      : { icon: path.join(import.meta.dirname, 'icon.png') }),
    width: 1200,
    height: 800,
    show: false,
    webPreferences: {
      preload: path.join(import.meta.dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  // Native frames take up a platform-dependent part of the window bounds.
  const [width, height] = window.getSize();
  const [contentWidth, contentHeight] = window.getContentSize();
  window.setMinimumSize(
    minimumWindowWidth + (width - contentWidth),
    minimumContentHeight + (height - contentHeight),
  );
  window.webContents.ipc.handle('foundry:preferred-languages', (event) => {
    const frame = event.senderFrame;
    return frame && frame === window.webContents.mainFrame && frame.origin === url
      ? app.getPreferredSystemLanguages()
      : [];
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, target) => {
    if (new URL(target).origin !== url) {
      event.preventDefault();
    }
  });
  window.once('ready-to-show', () => window.show());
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
