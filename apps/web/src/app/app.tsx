import { useEffect, useLayoutEffect } from 'react';
import { Route, Routes, Navigate } from 'react-router';
import { colorTheme, interfaceFont, monoFont } from '@foundry/contracts';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { client, queryClient } from './client';
import { DesktopTheme } from './desktop-theme';
import { Favicon } from './favicon';
import { useSettings, settingsQuery } from '../features/settings/state';
import { SettingsDialog } from '../features/settings/dialog';
import { panelPath } from '../features/settings/panels';
import ShellSideNav from '../shell';

export function App() {
  const { value } = useSettings();
  const color = value(colorTheme);
  const face = value(interfaceFont);
  const mono = value(monoFont);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.interfaceFont = face;
    root.dataset.monoFont = mono;
    return () => {
      delete root.dataset.interfaceFont;
      delete root.dataset.monoFont;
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
        <ShellSideNav />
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
