import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { Dialog, DialogContent, DialogTitle } from '#components/ui/dialog';
import { PANEL_GROUPS, panelPath } from '../panels';
import type { PanelId } from '../panels';
import { SettingsSidebar } from './settings-sidebar';

export function SettingsDialog() {
  const dialogRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();
  const { module, panel } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const active = PANEL_GROUPS.find((group) => group.id === module)?.panels.find((item) => item.id === panel);
  if (!active) {
    return <Navigate to={panelPath('appearance')} replace />;
  }
  const Panel = active.component;
  function selectPanel(id: PanelId) {
    if (id !== panel) {
      void navigate(panelPath(id), { state });
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          void navigate(state?.background ?? '/', { replace: true });
        }
      }}
    >
      <DialogContent
        ref={dialogRef}
        initialFocus={dialogRef}
        closeLabel={t('common.close')}
        className="
          flex h-160 max-h-[calc(100dvh-5rem)] w-[calc(100%-5rem)] max-w-240
          gap-0 overflow-hidden p-0
          data-nested-dialog-open:after:absolute
          data-nested-dialog-open:after:inset-0
          data-nested-dialog-open:after:bg-black/40
          data-nested-dialog-open:after:backdrop-blur-xs
          *:data-[slot=dialog-close]:hidden
        "
      >
        <DialogTitle className="sr-only">{t('settings.title')}</DialogTitle>
        <SettingsSidebar activeItem={active.id} onSelectPanel={selectPanel} />
        <section
          aria-label={t(active.label)}
          className="min-w-0 flex-1 overflow-y-auto bg-background p-6"
        >
          <Panel />
        </section>
      </DialogContent>
    </Dialog>
  );
}
