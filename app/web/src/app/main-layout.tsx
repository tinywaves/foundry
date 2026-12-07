import { AppSidebar } from '@/components/app-sidebar';
import { Separator } from '@/components/ui/separator';
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation, useMatch } from 'react-router-dom';

import { useDocumentTitle } from '@/hooks/use-document-title';

import { getPageTitleKey } from './navigation';
import { PageBreadcrumb } from './page-breadcrumb';
import {
  PageHeaderActionsProvider,
  PageHeaderActionsSlot,
} from './page-header-actions';

export function MainLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const skillDetail = useMatch('/library/skills/:name');
  const agentSkillDetail = useMatch('/agents/:agentId/skills/:name');
  const isSkillWorkspace = skillDetail !== null || agentSkillDetail !== null;
  const pageTitle = agentSkillDetail?.params.name
    ?? skillDetail?.params.name
    ?? t(getPageTitleKey(pathname));

  useDocumentTitle(pageTitle);

  return (
    <PageHeaderActionsProvider>
      <SidebarProvider className="h-svh pb-6">
        <AppSidebar className="pb-6" />
        <SidebarInset
          className={isSkillWorkspace
            ? 'h-full min-w-0 overflow-hidden'
            : 'min-w-0'}
        >
          <header
            className="
              flex h-16 shrink-0 items-center gap-2 transition-[width,height]
              ease-linear
              group-has-data-[collapsible=icon]/sidebar-wrapper:h-12
            "
          >
            <div className="flex min-w-0 items-center gap-2 px-4">
              <SidebarTrigger size="icon" className="-ml-1" />
              <Separator
                orientation="vertical"
                className="
                  mr-2
                  data-vertical:h-4 data-vertical:self-auto
                "
              />
              <PageBreadcrumb
                items={agentSkillDetail
                  ? [
                      {
                        label: t('nav.skills'),
                        to: `/agents/${encodeURIComponent(agentSkillDetail.params.agentId ?? '')}/skills`,
                      },
                      { label: agentSkillDetail.params.name ?? '' },
                    ]
                  : (skillDetail
                      ? [
                          { label: t('nav.skills'), to: '/library/skills' },
                          { label: skillDetail.params.name ?? '' },
                        ]
                      : [{ label: t(getPageTitleKey(pathname)) }])}
              />
            </div>
            <PageHeaderActionsSlot />
          </header>
          <Outlet />
        </SidebarInset>
      </SidebarProvider>
    </PageHeaderActionsProvider>
  );
}
