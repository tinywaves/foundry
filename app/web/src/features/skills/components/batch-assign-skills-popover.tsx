import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoaderCircleIcon, Trash2Icon, UserRoundPlusIcon } from 'lucide-react';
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
import { Skeleton } from '@/components/ui/skeleton';
import { AgentToggles } from '@/features/agents/components/agent-toggles';

import {
  batchAssignmentMutationKey,
  batchDeleteMutationKey,
  deleteSkill,
  listSkillAssignments,
  skillQueryKey,
  skillAssignmentsQueryKey,
  skillsQueryKey,
  SkillApiError,
  updateSkillAssignment,
} from '../api';
import { batchAssignmentChanges } from '../batch-assignments';
import type { BatchAssignmentChange } from '../batch-assignments';

interface BatchDeleteResult {
  completed: number;
  failed: string[];
}

async function deleteSkills(names: string[]): Promise<BatchDeleteResult> {
  let completed = 0;
  const failed: string[] = [];
  for (const name of names) {
    try {
      await deleteSkill(name);
      completed += 1;
    } catch {
      failed.push(name);
    }
  }
  return { completed, failed };
}

export function BatchAssignSkillsPopover({
  names,
  onAssigned,
  onDeleted,
}: {
  names: string[];
  onAssigned: () => void;
  onDeleted: (remainingNames: string[]) => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [agentIds, setAgentIds] = useState<string[]>([]);
  const isAssigning = useIsMutating({ mutationKey: ['skill-assignment'] }) > 0;
  const query = useQuery({
    queryKey: skillAssignmentsQueryKey,
    queryFn: ({ signal }) => listSkillAssignments(signal),
    enabled: isOpen,
  });
  const mutation = useMutation({
    mutationKey: batchAssignmentMutationKey,
    mutationFn: async (changes: BatchAssignmentChange[]) => {
      let completed = 0;
      const errors: unknown[] = [];
      for (const { name, agentId, isAssigned } of changes) {
        try {
          await updateSkillAssignment(name, agentId, isAssigned);
          completed += 1;
        } catch (error) {
          errors.push(error);
        }
      }
      return { completed, errors };
    },
    onSuccess: async ({ completed, errors }) => {
      await queryClient.invalidateQueries({ queryKey: skillAssignmentsQueryKey });
      if (errors.length > 0) {
        toast.error(t('skills.batchAssignPartial', { completed, failed: errors.length }), {
          description: t(errors.some((error) => error instanceof SkillApiError && error.code === 'SKILL_LINK_CONFLICT')
            ? 'skills.linkConflict'
            : 'skills.assignmentError'),
        });
        return;
      }
      toast.success(t('skills.batchAssigned'));
      setIsOpen(false);
      onAssigned();
    },
  });
  const remove = useMutation({
    mutationKey: batchDeleteMutationKey,
    mutationFn: deleteSkills,
    onSuccess: async ({ completed, failed }, deletedNames) => {
      setIsConfirmingDelete(false);
      for (const name of deletedNames) {
        queryClient.removeQueries({ queryKey: skillQueryKey(name), exact: true });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: skillsQueryKey }),
        queryClient.invalidateQueries({ queryKey: skillAssignmentsQueryKey }),
      ]);
      onDeleted(failed);
      if (failed.length > 0) {
        toast.error(t(completed > 0 ? 'skills.batchDeleteSkillsPartial' : 'skills.batchDeleteSkillsError', {
          completed,
          failed: failed.length,
        }));
        return;
      }
      toast.success(t('skills.batchDeleteSkillsSuccess'));
    },
    onError: () => {
      setIsConfirmingDelete(false);
      toast.error(t('skills.batchDeleteSkillsError'));
    },
  });
  const isDisabled = !query.isSuccess || agentIds.length === 0 || mutation.isPending || isAssigning;
  const isDeletingDisabled = mutation.isPending || remove.isPending || isAssigning;
  function applyAssignments(isAssigned: boolean) {
    if (!isDisabled) {
      mutation.mutate(batchAssignmentChanges(query.data.skills, names, agentIds, isAssigned));
    }
  }

  return (
    <>
      <Popover
        open={isOpen}
        onOpenChange={(open) => {
          if (mutation.isPending || remove.isPending) {
            return;
          }

          setIsOpen(open);
          if (!open) {
            setAgentIds([]);
          }
        }}
      >
        <PopoverTrigger render={<Button variant="outline" disabled={isDeletingDisabled} />}>
          <UserRoundPlusIcon />
          <span>{t('skills.batch')}</span>
          <span className="text-muted-foreground tabular-nums">{names.length}</span>
        </PopoverTrigger>
        <PopoverContent align="end" aria-label={t('skills.batch')}>
          <div className="flex flex-col gap-4" aria-busy={mutation.isPending}>
            <div className="flex flex-col gap-2">
              {query.isPending && <Skeleton className="h-16 w-full" />}
              {query.isError && (
                <div role="alert" className="space-y-2">
                  <p className="text-xs text-muted-foreground">{t('skills.assignmentError')}</p>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={query.isFetching}
                    onClick={() => {
                      void query.refetch();
                    }}
                  >
                    {t('common.retry')}
                  </Button>
                </div>
              )}
              {query.isSuccess && query.data.agents.length === 0 && (
                <p
                  className="text-xs text-muted-foreground"
                >
                  {t('skills.noAgents')}
                </p>
              )}
              {query.isSuccess && (
                <AgentToggles
                  agents={query.data.agents}
                  value={agentIds}
                  onValueChange={setAgentIds}
                  label={t('skills.batch')}
                  disabled={mutation.isPending}
                  shouldShowNames
                />
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={isDisabled} onClick={() => applyAssignments(false)}>
                {mutation.isPending && !(mutation.variables[0]?.isAssigned) && (
                  <LoaderCircleIcon
                    className="animate-spin"
                  />
                )}
                <span>{t('skills.unassign')}</span>
              </Button>
              <Button type="button" disabled={isDisabled} onClick={() => applyAssignments(true)}>
                {mutation.isPending && (mutation.variables[0]?.isAssigned) && (
                  <LoaderCircleIcon
                    className="animate-spin"
                  />
                )}
                <span>{t('skills.assign')}</span>
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isDeletingDisabled}
                onClick={() => {
                  setIsOpen(false);
                  setAgentIds([]);
                  setIsConfirmingDelete(true);
                }}
              >
                <Trash2Icon />
                <span>{t('skills.delete')}</span>
              </Button>
            </div>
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
              <DialogTitle>{t('skills.batchDeleteSkillsTitle')}</DialogTitle>
              <DialogDescription>
                {t('skills.batchDeleteSkillsDescription', { count: names.length })}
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
                  remove.mutate(names);
                }}
              >
                {remove.isPending && <LoaderCircleIcon className="animate-spin" />}
                <span>{t('skills.delete')}</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
