import type { Skill } from '@dhzh/foundry-shared';
import { Trans, useTranslation } from 'react-i18next';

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
          <DialogTitle className="pr-6 leading-relaxed">
            <Trans
              i18nKey="skills.assignDialogTitle"
              values={{ name: skill.name }}
              components={{
                skillName: (
                  <code
                    className="
                      rounded-sm bg-muted px-1 py-0.5 font-mono text-sm
                      wrap-anywhere
                    "
                  />
                ),
              }}
            />
          </DialogTitle>
          <DialogDescription>{t('skills.assignDescription')}</DialogDescription>
        </DialogHeader>
        <SkillAgentToggles name={skill.name} />
      </DialogContent>
    </Dialog>
  );
}
