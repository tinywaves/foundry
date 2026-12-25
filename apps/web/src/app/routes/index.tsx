import { Route, Routes, Navigate, useLocation, useMatch } from 'react-router';
import { PageLayout } from '#components/shell/page-layout';
import Shell from '../../components/shell';
import { ProvidersPage } from '../../features/agents/providers';
import { SitesPage } from '../../features/library/sites';
import { SettingsDialog } from '../../features/settings/dialog';
import { panelPath } from '../../features/settings/panels';
import { providersPath, sitesPath } from './paths';

export function AppRoutes() {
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
