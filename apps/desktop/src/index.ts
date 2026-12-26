import process from 'node:process';
import { elapsed } from '@foundry/logging';
import { createLogger } from '@foundry/logging/node';
import { ensureServer, getPaths, serverURL } from '@foundry/runtime';
import { app, dialog } from 'electron';
import { author, license, version as applicationVersion } from '../../../package.json';
import { installApplicationMenu } from './menu';
import { installUpdates } from './updates';
import { createWindow } from './window';

const logger = createLogger(getPaths().logs, 'desktop');
const started = performance.now();
logger.log('desktop.starting');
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
    await ensureServer(url, { logger });
  }
  const window = createWindow(url, isDevelopment);
  window.on('unresponsive', () => logger.log('desktop.unresponsive'));
  window.on('responsive', () => logger.log('desktop.responsive'));
  window.once('closed', () => logger.log('desktop.closed', { durationMs: elapsed(started) }));
  window.webContents.on('render-process-gone', (_event, details) => {
    logger.log('desktop.renderer.gone', { exitCode: details.exitCode });
  });
  const checkForUpdates = installUpdates(window, url, logger);
  installApplicationMenu(window, url, isDevelopment, checkForUpdates);
  await window.loadURL(url);
  logger.log('desktop.ready', { durationMs: elapsed(started) });
  if (devPort) {
    process.send?.('ready');
  }
}

app.once('ready', async () => {
  try {
    await start();
  } catch (error) {
    logger.log('desktop.failed', { durationMs: elapsed(started) }, error);
    dialog.showErrorBox('Foundry startup failed', String(error));
    app.exit(1);
  }
});
