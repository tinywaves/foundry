import { TooltipProvider } from './components/ui/tooltip';
import { Toaster } from './components/ui/sonner';
import { SkillStatusBar } from './components/skill-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { createHashRouter, Navigate, Outlet, RouterProvider } from 'react-router-dom';

import { MainLayout } from './app/main-layout';
import { FullScreenLayout } from './app/full-screen-layout';
import { mainRoutePaths } from './app/navigation';
import { InstructionsPage } from './features/instructions/instructions-page';
import { SkillsPage } from './features/skills/skills-page';
import { SkillDetailPage } from './features/skills/skill-detail-page';
import { AgentSkillDetailPage } from './features/skills/agent-skill-detail-page';
import { SettingsPage } from './features/settings/settings-page';
import { SettingsProvider } from './features/settings/state/settings-provider';
import { useSettings } from './features/settings/state/use-settings';
import { queryClient } from './lib/query-client';

function EmptyPage() {
  return null;
}

function getMainPage(path: string) {
  switch (path) {
    case '/library/instructions': {
      return <InstructionsPage />;
    }
    case '/library/skills': {
      return <SkillsPage />;
    }
    default: {
      return <EmptyPage />;
    }
  }
}

const router = createHashRouter([
  {
    element: <RootLayout />,
    children: [
      {
        element: <MainLayout />,
        children: [
          ...mainRoutePaths.map((path) => ({
            path,
            element: getMainPage(path),
          })),
          {
            path: '/library/skills/:name',
            element: <SkillDetailPage />,
          },
          {
            path: '/agents/:agentId/skills',
            element: <SkillsPage />,
          },
          {
            path: '/agents/:agentId/skills/:name',
            element: <AgentSkillDetailPage />,
          },
        ],
      },
      {
        element: <FullScreenLayout />,
        children: [
          {
            path: '/settings',
            element: <SettingsPage />,
          },
        ],
      },
      {
        path: '*',
        element: <Navigate to="/dashboard" replace />,
      },
    ],
  },
]);

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <SettingsProvider>
          <AppContent />
        </SettingsProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

function AppContent() {
  const { theme } = useSettings();

  return (
    <>
      <RouterProvider router={router} />
      <Toaster theme={theme} position="top-center" />
    </>
  );
}

function RootLayout() {
  return (
    <>
      <Outlet />
      <SkillStatusBar />
    </>
  );
}
