import { Activity, useLayoutEffect, useState } from 'react';
import { Route, Routes, Navigate, useLocation, useMatch } from 'react-router';
import { colorTheme, interfaceFont, monospaceFont } from '@foundry/contracts';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { minimumWindowWidth } from '../../../window-size';
import { useSetting } from './settings';
import { useLiveUpdates } from './server';
import { LanguageProvider } from './i18n';
import { providersPath, sitesPath } from './paths';
import { fontFamily } from '../features/settings/panels/appearance/font-family';
import { NotificationsProvider } from '../features/notifications';
import { SettingsDialog } from '../features/settings/dialog';
import { panelPath } from '../features/settings/panels';
import { ProvidersPage } from '../features/agents/providers';
import { SitesPage } from '../features/library/sites';
import Shell from '../components/shell';
import { PageLayout } from '../components/shell/page-layout';
import { WindowTooSmall } from '../components/shell/window-too-small';

function AppRoutes() {
  const settingsOpen = useMatch('/settings/*');
  const { state } = useLocation();
  return (
    <>
      <Shell>
        <Routes location={settingsOpen ? state?.background ?? '/' : undefined}>
          <Route path="/" element={<PageLayout />} />
          <Route path={providersPath} element={<ProvidersPage />} />
          <Route path={sitesPath} element={<SitesPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Shell>
      {settingsOpen && (
        <Routes>
          <Route path="/settings/:module/:panel" element={<SettingsDialog />} />
          <Route path="/settings/*" element={<Navigate to={panelPath('appearance')} replace />} />
        </Routes>
      )}
    </>
  );
}

function WindowContent() {
  const hasEnoughWidth = useMediaQuery(`(min-width: ${minimumWindowWidth}px)`);
  // Skip the desktop tree on small initial loads, then preserve drafts across resizes.
  const [hasOpened, setHasOpened] = useState(hasEnoughWidth);
  if (hasEnoughWidth && !hasOpened) {
    setHasOpened(true);
  }
  return (
    <>
      {!hasEnoughWidth && <WindowTooSmall />}
      {hasOpened && (
        <Activity mode={hasEnoughWidth ? 'visible' : 'hidden'}>
          <NotificationsProvider>
            <AppRoutes />
          </NotificationsProvider>
        </Activity>
      )}
    </>
  );
}

export function App() {
  const color = useSetting(colorTheme);
  const face = useSetting(interfaceFont);
  const mono = useSetting(monospaceFont);
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.setProperty('--interface-font', face === 'system' ? '' : fontFamily(interfaceFont, face));
    style.setProperty('--monospace-font', fontFamily(monospaceFont, mono));
    return () => {
      style.removeProperty('--interface-font');
      style.removeProperty('--monospace-font');
    };
  }, [face, mono]);
  useLiveUpdates();
  return (
    <Theme theme={neutralTheme} mode={color}>
      <LanguageProvider>
        <WindowContent />
      </LanguageProvider>
    </Theme>
  );
}
