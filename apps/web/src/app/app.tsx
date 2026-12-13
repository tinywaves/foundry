import { useEffect, useLayoutEffect } from 'react';
import { Route, Routes, Navigate } from 'react-router';
import { colorTheme, interfaceFont, monospaceFont } from '@foundry/contracts';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { client, queryClient } from './client';
import { DesktopTheme } from './desktop-theme';
import { Favicon } from './favicon';
import { useSettings, settingsQuery } from '../features/settings/state';
import { fontFamily } from '../features/settings/font-family';
import { SettingsDialog } from '../features/settings/dialog';
import { panelPath } from '../features/settings/panels';
import Shell from '../components/shell';

export function App() {
  const { value } = useSettings();
  const color = value(colorTheme);
  const face = value(interfaceFont);
  const mono = value(monospaceFont);
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.setProperty('--interface-font', fontFamily(interfaceFont, face));
    style.setProperty('--monospace-font', fontFamily(monospaceFont, mono));
    return () => {
      style.removeProperty('--interface-font');
      style.removeProperty('--monospace-font');
    };
  }, [face, mono]);
  useEffect(() => client.subscribe(() => {
    void queryClient.invalidateQueries({ queryKey: settingsQuery.queryKey });
  }), []);
  return (
    <Theme theme={neutralTheme} mode={color === 'light' || color === 'dark' ? color : 'system'}>
      <DesktopTheme isSystem={color === 'system'} />
      <Favicon />
      <LayerProvider>
        <Shell />
        <Routes>
          <Route path="/" element={null} />
          <Route path="/settings/:module/:panel" element={<SettingsDialog />} />
          <Route path="/settings/*" element={<Navigate to={panelPath('appearance')} replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </LayerProvider>
    </Theme>
  );
}
