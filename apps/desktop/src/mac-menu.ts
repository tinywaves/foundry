import { Menu } from 'electron';
import type { BrowserWindow } from 'electron';
import { hideDeveloperTools } from './dev-tools';

function buildMacMenu(window: BrowserWindow, isShortcutEnabled: boolean) {
  return Menu.buildFromTemplate([
    {
      role: 'appMenu',
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        {
          label: 'Settings…',
          accelerator: isShortcutEnabled ? 'Command+,' : undefined,
          click() {
            window.show();
            window.webContents.send('foundry:open-settings');
          },
        },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
  ]);
}

export function installMacMenu(window: BrowserWindow, origin: string, isDevelopment: boolean) {
  let isShortcutEnabled = true;
  function applyMenu() {
    const menu = buildMacMenu(window, isShortcutEnabled);
    if (!isDevelopment) {
      hideDeveloperTools(menu);
    }
    Menu.setApplicationMenu(menu);
  }
  applyMenu();
  window.webContents.ipc.on('foundry:settings-shortcut', ({ senderFrame }, isEnabled: unknown) => {
    if (
      isEnabled === isShortcutEnabled
      || typeof isEnabled !== 'boolean'
      || senderFrame !== window.webContents.mainFrame
      || senderFrame.origin !== origin
    ) {
      return;
    }
    // macOS reads accelerators when Electron installs the menu.
    isShortcutEnabled = isEnabled;
    applyMenu();
  });
}
