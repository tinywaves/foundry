import process from 'node:process';
import { Menu } from 'electron';
import type { BrowserWindow } from 'electron';
import { hideDeveloperTools } from './dev-tools';
import { isMenuLocale, menuLabels } from './labels';
import type { MenuLocale } from './labels';
import { installMacMenu } from './macos';

export function installApplicationMenu(
  window: BrowserWindow,
  origin: string,
  isDevelopment: boolean,
  checkForUpdates: () => void,
) {
  if (process.platform === 'darwin') {
    installMacMenu(window, origin, isDevelopment, checkForUpdates);
    return;
  }
  function applyMenu(locale: MenuLocale) {
    const menu = Menu.buildFromTemplate([
      { role: 'fileMenu' },
      { role: 'editMenu' },
      { role: 'viewMenu' },
      { role: 'windowMenu' },
      {
        role: 'help',
        submenu: [
          {
            label: menuLabels[locale].checkForUpdates,
            click: checkForUpdates,
          },
          { role: 'about' },
        ],
      },
    ]);
    if (!isDevelopment) {
      hideDeveloperTools(menu);
    }
    Menu.setApplicationMenu(menu);
  }
  applyMenu('en');
  window.webContents.ipc.on('foundry:menu-locale', ({ senderFrame }, value: unknown) => {
    if (
      isMenuLocale(value)
      && senderFrame === window.webContents.mainFrame
      && senderFrame.origin === origin
    ) {
      applyMenu(value);
    }
  });
}
