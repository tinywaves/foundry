import type { Skill } from '@dhzh/foundry-shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LoaderCircleIcon } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

import { deleteSkill, skillQueryKey, skillsQueryKey } from '../api';

export function DeleteSkillDialog({ skill, onClose, onDeleted }: {
  skill: Skill;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => deleteSkill(skill.name),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: skillQueryKey(skill.name), exact: true });
      void queryClient.invalidateQueries({ queryKey: skillsQueryKey });
      toast.success(t('skills.deleted'));
      onClose();
      onDeleted?.();
    },
    onError: () => toast.error(t('skills.deleteError')),
  });
  const close = () => {
    if (!mutation.isPending) {
      onClose();
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
    >
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{t('skills.deleteConfirmTitle')}</DialogTitle>
          <DialogDescription>
            <Trans
              i18nKey="skills.deleteConfirmDescription"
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
          <Button type="button" variant="ghost" disabled={mutation.isPending} onClick={close}>{t('common.cancel')}</Button>
          <Button type="button" variant="destructive" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending && <LoaderCircleIcon className="animate-spin" />}
            <span>{t('skills.delete')}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
