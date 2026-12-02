import {
  SKILL_DESCRIPTION_MAX_LENGTH,
  isValidSkillName,
  normalizeSkillName,
} from '@dhzh/foundry-shared';
import type { CreateSkillInput, Skill } from '@dhzh/foundry-shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LoaderCircleIcon, PlusIcon, SaveIcon, XIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { RequiredLabel } from '@/components/required-label';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

import { createSkill, updateSkill, SkillApiError, skillQueryKey, skillsQueryKey } from '../api';

export function CreateSkillDialog({ skill, onClose }: { skill?: Skill; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const nameId = useId();
  const descriptionId = useId();
  const isEditing = skill !== undefined;
  const [name, setName] = useState(skill?.name ?? '');
  const [description, setDescription] = useState(skill?.description ?? '');
  const mutation = useMutation({
    mutationFn: (input: CreateSkillInput) => (skill ? updateSkill(skill.name, input) : createSkill(input)),
    onSuccess: (saved) => {
      if (skill && skill.name !== saved.name) {
        queryClient.removeQueries({ queryKey: skillQueryKey(skill.name), exact: true });
      }
      queryClient.setQueryData(skillQueryKey(saved.name), saved);
      void queryClient.invalidateQueries({ queryKey: skillsQueryKey });
      toast.success(t(isEditing ? 'skills.updated' : 'skills.created'));
      onClose();
      if (!isEditing) {
        void navigate(`/library/skills/${encodeURIComponent(saved.name)}`);
      }
    },
    onError: (error) => {
      if (error instanceof SkillApiError && error.code === 'SKILL_LINK_CONFLICT') {
        toast.error(t('skills.linkConflict'));
      } else if (error instanceof SkillApiError && error.code === 'SKILL_NAME_CONFLICT') {
        toast.error(t('skills.nameConflict'));
      } else {
        toast.error(t(isEditing ? 'skills.updateError' : 'skills.createError'));
      }
    },
  });
  const isPending = mutation.isPending;
  const canSubmit = isValidSkillName(name)
    && Boolean(description.trim()) && !isPending;

  function close() {
    if (!isPending) {
      onClose();
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="
          max-h-[calc(100vh-2rem)] overflow-y-auto
          sm:max-w-120
        "
      >
        <form
          className="flex flex-col gap-4"
          aria-busy={isPending}
          onSubmit={(event) => {
            event.preventDefault();
            if (canSubmit) {
              mutation.mutate({ name: normalizeSkillName(name), description: description.trim() });
            }
          }}
        >
          <DialogHeader className="pr-8">
            <DialogTitle>{t(isEditing ? 'skills.editTitle' : 'skills.createManually')}</DialogTitle>
            <DialogDescription>{t(isEditing ? 'skills.editDescription' : 'skills.createManuallyDescription')}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <RequiredLabel htmlFor={nameId}>{t('skills.name')}</RequiredLabel>
            <Input
              id={nameId}
              autoFocus
              required
              aria-describedby={`${nameId}-hint`}
              placeholder={t('skills.namePlaceholder')}
              value={name}
              disabled={isPending}
              onChange={(event) => {
                setName(event.target.value);
              }}
            />
            <p id={`${nameId}-hint`} className="text-xs text-muted-foreground">
              {t('skills.nameHint')}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <RequiredLabel htmlFor={descriptionId}>{t('skills.description')}</RequiredLabel>
            <Textarea
              id={descriptionId}
              required
              rows={3}
              maxLength={SKILL_DESCRIPTION_MAX_LENGTH}
              placeholder={t('skills.descriptionPlaceholder')}
              value={description}
              disabled={isPending}
              onChange={(event) => {
                setDescription(event.target.value);
              }}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={isPending} onClick={close}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {isPending ? <LoaderCircleIcon className="animate-spin" /> : (isEditing ? <SaveIcon /> : <PlusIcon />)}
              <span>{t(isPending ? (isEditing ? 'skills.updating' : 'skills.creating') : (isEditing ? 'skills.saveChanges' : 'skills.create'))}</span>
            </Button>
          </DialogFooter>
        </form>
        <DialogClose
          disabled={isPending}
          render={(
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-2 right-2"
            />
          )}
        >
          <XIcon />
          <span className="sr-only">{t('a11y.close')}</span>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
