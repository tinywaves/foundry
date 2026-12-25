import process from 'node:process';
import { Menu } from 'electron';
import type { BrowserWindow } from 'electron';
import { hideDeveloperTools } from './dev-tools';
import { installMacMenu } from './macos';

export function installApplicationMenu(window: BrowserWindow, origin: string, isDevelopment: boolean) {
  if (process.platform === 'darwin') {
    installMacMenu(window, origin, isDevelopment);
  } else if (!isDevelopment) {
    const menu = Menu.getApplicationMenu();
    if (menu) {
      hideDeveloperTools(menu);
      Menu.setApplicationMenu(menu);
    }
  }
}
