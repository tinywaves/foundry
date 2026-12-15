import { useEffect, useLayoutEffect } from 'react';
import { Route, Routes, Navigate } from 'react-router';
import { colorTheme, interfaceFont, monospaceFont } from '@foundry/contracts';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { subscribeToSettings, useSetting } from './settings';
import { DesktopTheme } from './desktop-theme';
import { Favicon } from './favicon';
import { LanguageProvider } from './i18n';
import { fontFamily } from '../features/settings/panels/appearance/font-family';
import { NotificationsProvider } from '../features/notifications';
import { SettingsDialog } from '../features/settings/dialog';
import { panelPath } from '../features/settings/panels';
import Shell from '../components/shell';

export function App() {
  const color = useSetting(colorTheme);
  const face = useSetting(interfaceFont);
  const mono = useSetting(monospaceFont);
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.setProperty('--interface-font', fontFamily(interfaceFont, face));
    style.setProperty('--monospace-font', fontFamily(monospaceFont, mono));
    return () => {
      style.removeProperty('--interface-font');
      style.removeProperty('--monospace-font');
    };
  }, [face, mono]);
  useEffect(subscribeToSettings, []);
  return (
    <Theme theme={neutralTheme} mode={color}>
      <DesktopTheme isSystem={color === 'system'} />
      <Favicon />
      <LanguageProvider>
        <NotificationsProvider>
          <LayerProvider>
            <Shell />
            <Routes>
              <Route path="/" element={null} />
              <Route path="/settings/:module/:panel" element={<SettingsDialog />} />
              <Route path="/settings/*" element={<Navigate to={panelPath('appearance')} replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </LayerProvider>
        </NotificationsProvider>
      </LanguageProvider>
    </Theme>
  );
}
