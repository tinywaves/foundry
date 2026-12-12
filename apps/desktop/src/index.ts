import process from 'node:process';
import { ensureServer, serverURL } from '@foundry/runtime';
import { app, BrowserWindow, dialog } from 'electron';

app.setName('Foundry');
app.on('window-all-closed', () => app.quit());

async function start() {
  const devPort = process.env.FOUNDRY_DEV_WEB_PORT;
  const url = serverURL(devPort);
  if (!devPort) {
    await ensureServer(url);
  }
  const window = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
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
