import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ArrowLeftIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';

import { useDocumentTitle } from '@/hooks/use-document-title';

import { getPageTitleKey } from './navigation';

export interface FullScreenNavigationState {
  backTo: string;
}

export function FullScreenLayout() {
  const { t } = useTranslation();
  const { pathname, state }: { pathname: string; state: unknown } = useLocation();
  const navigate = useNavigate();
  const backTo = isFullScreenNavigationState(state) ? state.backTo : '/dashboard';
  const pageTitle = t(getPageTitleKey(pathname));

  useDocumentTitle(pageTitle);

  const handleBack = () => {
    void navigate(backTo);
  };

  return (
    <div
      data-slot="full-screen-layout"
      className="flex h-dvh flex-col overflow-hidden bg-background pb-6"
    >
      <header
        className="
          flex h-16 shrink-0 items-center gap-2 transition-[width,height]
          ease-linear
        "
      >
        <div className="flex items-center gap-2 px-4">
          <Button
            variant="ghost"
            size="icon"
            className="-ml-1"
            onClick={handleBack}
          >
            <ArrowLeftIcon />
            <span className="sr-only">{t('a11y.goBack')}</span>
          </Button>
          <Separator
            orientation="vertical"
            className="
              mr-2
              data-vertical:h-4 data-vertical:self-auto
            "
          />
          <span className="text-sm font-medium">
            {pageTitle}
          </span>
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-hidden">
        <Outlet />
      </main>
    </div>
  );
}

function isFullScreenNavigationState(
  value: unknown,
): value is FullScreenNavigationState {
  return typeof value === 'object'
    && value !== null
    && 'backTo' in value
    && typeof value.backTo === 'string'
    && value.backTo.length > 0;
}
