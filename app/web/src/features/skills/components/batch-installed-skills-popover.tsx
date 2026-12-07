import type { AgentSkillSummary } from '@dhzh/foundry-shared';
import { getAgentSkillBringInBlockReason } from '@dhzh/foundry-shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  LayersIcon,
  LoaderCircleIcon,
  PackagePlusIcon,
  Trash2Icon,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  agentSkillsQueryKey,
  batchInstalledSkillsMutationKey,
  bringInAgentSkill,
  deleteInstalledAgentSkill,
} from '@/features/agents/api';

import { skillAssignmentsQueryKey, skillsQueryKey } from '../api';

interface BatchResult {
  completed: number;
  failed: string[];
}

async function runBatch(
  skills: AgentSkillSummary[],
  operation: (skill: AgentSkillSummary) => Promise<unknown>,
): Promise<BatchResult> {
  let completed = 0;
  const failed: string[] = [];
  for (const skill of skills) {
    try {
      await operation(skill);
      completed += 1;
    } catch {
      failed.push(skill.directoryName);
    }
  }
  return { completed, failed };
}

export function BatchInstalledSkillsPopover({
  agentId,
  skills,
  disabled,
  onSelectionChange,
}: {
  agentId: string;
  skills: AgentSkillSummary[];
  disabled: boolean;
  onSelectionChange: (directoryNames: string[]) => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const eligibleSkills = skills.filter((skill) => getAgentSkillBringInBlockReason(skill) === undefined);
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: agentSkillsQueryKey(agentId) }),
    queryClient.invalidateQueries({ queryKey: skillAssignmentsQueryKey }),
    queryClient.invalidateQueries({ queryKey: skillsQueryKey }),
  ]);
  const bringIn = useMutation({
    mutationKey: batchInstalledSkillsMutationKey(agentId),
    mutationFn: (selected: AgentSkillSummary[]) => runBatch(
      selected,
      (skill) => bringInAgentSkill(agentId, skill.directoryName),
    ),
    onSuccess: async ({ completed, failed }) => {
      await refresh();
      onSelectionChange(failed);
      if (failed.length > 0) {
        toast.error(t(completed > 0 ? 'skills.batchPartial' : 'skills.batchBringInError', {
          completed,
          failed: failed.length,
        }));
        return;
      }
      setIsOpen(false);
      toast.success(t('skills.batchBringInSuccess'));
    },
    onError: () => toast.error(t('skills.batchBringInError')),
  });
  const remove = useMutation({
    mutationKey: batchInstalledSkillsMutationKey(agentId),
    mutationFn: (selected: AgentSkillSummary[]) => runBatch(
      selected,
      (skill) => deleteInstalledAgentSkill(agentId, skill.directoryName),
    ),
    onSuccess: async ({ completed, failed }) => {
      await refresh();
      setIsConfirmingDelete(false);
      onSelectionChange(failed);
      if (failed.length > 0) {
        toast.error(t(completed > 0 ? 'skills.batchPartial' : 'skills.batchDeleteError', {
          completed,
          failed: failed.length,
        }));
        return;
      }
      toast.success(t('skills.batchDeleteSuccess'));
    },
    onError: () => {
      setIsConfirmingDelete(false);
      toast.error(t('skills.batchDeleteError'));
    },
  });
  const isPending = bringIn.isPending || remove.isPending;

  return (
    <>
      <Popover
        open={isOpen}
        onOpenChange={(open) => {
          if (!isPending) {
            setIsOpen(open);
          }
        }}
      >
        <PopoverTrigger
          render={(
            <Button
              type="button"
              variant="outline"
              disabled={disabled || isPending}
            />
          )}
        >
          <LayersIcon />
          <span>{t('skills.batch')}</span>
          <span className="text-muted-foreground tabular-nums">{skills.length}</span>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          aria-label={t('skills.batch')}
          className="w-52"
        >
          <div className="flex flex-col gap-2" aria-busy={isPending}>
            {eligibleSkills.length > 0 && (
              <Button
                type="button"
                variant="outline"
                className="w-full justify-start"
                disabled={isPending}
                onClick={() => {
                  bringIn.mutate(eligibleSkills);
                }}
              >
                {bringIn.isPending
                  ? <LoaderCircleIcon className="animate-spin" />
                  : <PackagePlusIcon />}
                <span>{t('skills.bringIn')}</span>
              </Button>
            )}
            <Button
              type="button"
              variant="destructive"
              className="w-full justify-start"
              disabled={isPending}
              onClick={() => {
                setIsOpen(false);
                setIsConfirmingDelete(true);
              }}
            >
              <Trash2Icon />
              <span>{t('skills.deleteInstalled')}</span>
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      {isConfirmingDelete && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !remove.isPending) {
              setIsConfirmingDelete(false);
            }
          }}
        >
          <DialogContent showCloseButton={false}>
            <DialogHeader>
              <DialogTitle>{t('skills.batchDeleteTitle')}</DialogTitle>
              <DialogDescription>
                {t('skills.batchDeleteDescription', { count: skills.length })}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                disabled={remove.isPending}
                onClick={() => {
                  setIsConfirmingDelete(false);
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={remove.isPending}
                onClick={() => {
                  remove.mutate(skills);
                }}
              >
                {remove.isPending && <LoaderCircleIcon className="animate-spin" />}
                <span>{t('skills.deleteInstalled')}</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
