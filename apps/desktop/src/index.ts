import process from 'node:process';
import { ensureServer, serverURL } from '@foundry/runtime';
import { app, dialog } from 'electron';
import { author, license, version as applicationVersion } from '../../../package.json';
import { installApplicationMenu } from './menu';
import { installUpdates } from './updates';
import { createWindow } from './window';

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
  const window = createWindow(url, isDevelopment);
  const checkForUpdates = installUpdates(window, url);
  installApplicationMenu(window, url, isDevelopment, checkForUpdates);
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
