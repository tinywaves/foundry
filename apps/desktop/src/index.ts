import path from 'node:path';
import process from 'node:process';
import { ensureServer, serverURL } from '@foundry/runtime';
import { app, BrowserWindow, dialog, Menu } from 'electron';
import { author, license, version as applicationVersion } from '../../../package.json';
import { minimumWindowWidth } from '../../window-size';
import { hideDeveloperTools } from './dev-tools';
import { installMacMenu } from './mac-menu';

const minimumContentHeight = 600;

app.setName('Foundry');
app.on('window-all-closed', () => app.quit());

async function start() {
  if (process.platform === 'darwin') {
    const licenseName = license.replace('Apache-', 'Apache ');
    app.setAboutPanelOptions({
      applicationVersion,
      // The bundle's build number repeats the release version in parentheses.
      version: '',
      copyright: `© ${new Date().getFullYear()} ${author.name}  ·  ${licenseName}`,
    });
  }
  const devPort = process.env.FOUNDRY_DEV_WEB_PORT;
  const isDevelopment = !app.isPackaged && Boolean(devPort);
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
      devTools: isDevelopment,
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
  if (process.platform === 'darwin') {
    installMacMenu(window, url, isDevelopment);
  } else if (!isDevelopment) {
    const menu = Menu.getApplicationMenu();
    if (menu) {
      hideDeveloperTools(menu);
      Menu.setApplicationMenu(menu);
    }
  }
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
