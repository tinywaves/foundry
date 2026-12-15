import { TooltipProvider } from './components/ui/tooltip';
import { Toaster } from './components/ui/sonner';
import { QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from 'next-themes';
import { createHashRouter, Navigate, RouterProvider } from 'react-router-dom';

import { MainLayout } from './app/main-layout';
import { mainRoutePaths } from './app/navigation';
import { InstructionsPage } from './features/instructions/instructions-page';
import { SkillsPage } from './features/skills/skills-page';
import { SkillDetailPage } from './features/skills/skill-detail-page';
import { AgentSkillDetailPage } from './features/skills/agent-skill-detail-page';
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
        <ThemeProvider attribute="class" defaultTheme="system">
          <RouterProvider router={router} />
          <Toaster position="top-center" />
        </ThemeProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
