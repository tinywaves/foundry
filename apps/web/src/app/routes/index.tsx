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
  const location = useLocation();
  // Always supply a location so React Router keeps the background page and its drafts mounted.
  const background = settingsOpen ? location.state?.background ?? '/' : location;
  return (
    <>
      <Shell>
        <Routes location={background}>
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
