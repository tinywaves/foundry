import { Menu } from 'electron';
import type { BrowserWindow, WebFrameMain } from 'electron';
import { settingsTitles } from '../../../settings-titles';
import { hideDeveloperTools } from './dev-tools';
import { menuLabels } from './labels';
import type { MenuLocale } from './labels';

function isMenuLocale(value: unknown): value is MenuLocale {
  return typeof value === 'string' && Object.hasOwn(menuLabels, value);
}

function menuKey(item: Electron.MenuItem) {
  if (item.role) {
    return item.role.toLowerCase();
  }
  // Electron gives these Edit submenus roles only on their children.
  if (item.submenu?.items.some((child) => child.role?.toLowerCase() === 'showsubstitutions')) {
    return 'substitutions';
  }
  if (item.submenu?.items.some((child) => child.role?.toLowerCase() === 'startspeaking')) {
    return 'speech';
  }
}

function localizeMenu(menu: Electron.Menu, labels: Record<string, string>) {
  for (const item of menu.items) {
    const key = menuKey(item);
    if (key && Object.hasOwn(labels, key)) {
      item.label = labels[key];
    }
    if (item.submenu) {
      localizeMenu(item.submenu, labels);
    }
  }
}

function buildMacMenu(window: BrowserWindow, isShortcutEnabled: boolean, locale: MenuLocale) {
  const labels = menuLabels[locale];
  const menu = Menu.buildFromTemplate([
    {
      role: 'appMenu',
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        {
          label: `${settingsTitles[locale]}…`,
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
  localizeMenu(menu, labels);
  return menu;
}

export function installMacMenu(window: BrowserWindow, origin: string, isDevelopment: boolean) {
  let isShortcutEnabled = true;
  let locale: MenuLocale = 'en';
  function isMainFrame(frame: WebFrameMain | null) {
    return frame === window.webContents.mainFrame && frame.origin === origin;
  }
  function applyMenu() {
    const menu = buildMacMenu(window, isShortcutEnabled, locale);
    if (!isDevelopment) {
      hideDeveloperTools(menu);
    }
    Menu.setApplicationMenu(menu);
  }
  applyMenu();
  window.webContents.ipc.on('foundry:menu-locale', ({ senderFrame }, value: unknown) => {
    if (value === locale || !isMenuLocale(value) || !isMainFrame(senderFrame)) {
      return;
    }
    locale = value;
    applyMenu();
  });
  window.webContents.ipc.on('foundry:settings-shortcut', ({ senderFrame }, isEnabled: unknown) => {
    if (isEnabled === isShortcutEnabled || typeof isEnabled !== 'boolean' || !isMainFrame(senderFrame)) {
      return;
    }
    // macOS reads accelerators when Electron installs the menu.
    isShortcutEnabled = isEnabled;
    applyMenu();
  });
}
