import type { AgentSkillSummary } from '@dhzh/foundry-shared';
import { LoaderCircleIcon } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function DeleteInstalledSkillDialog({
  skill,
  isPending,
  onClose,
  onConfirm,
}: {
  skill: Pick<AgentSkillSummary, 'name'>;
  isPending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isPending) {
          onClose();
        }
      }}
    >
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{t('skills.deleteInstalledTitle')}</DialogTitle>
          <DialogDescription>
            <Trans
              i18nKey="skills.deleteInstalledDescription"
              values={{ name: skill.name }}
              components={{
                skillName: (
                  <code
                    className="
                      rounded-sm bg-muted px-1 py-0.5 font-mono wrap-anywhere
                    "
                  />
                ),
              }}
            />
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            disabled={isPending}
            onClick={onClose}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={onConfirm}
          >
            {isPending && <LoaderCircleIcon className="animate-spin" />}
            <span>{t('skills.deleteInstalled')}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
