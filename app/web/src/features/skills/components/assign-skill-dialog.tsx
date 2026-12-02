import type { Skill } from '@dhzh/foundry-shared';
import { useTranslation } from 'react-i18next';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

import { SkillAgentToggles } from './skill-agent-toggles';

export function AssignSkillDialog({ skill, onClose }: { skill: Skill; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('skills.assignTitle', { name: skill.name })}</DialogTitle>
          <DialogDescription>{t('skills.assignDescription')}</DialogDescription>
        </DialogHeader>
        <SkillAgentToggles name={skill.name} />
      </DialogContent>
    </Dialog>
  );
}
