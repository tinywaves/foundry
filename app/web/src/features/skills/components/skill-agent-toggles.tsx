import type { SkillAssignments } from '@dhzh/foundry-shared';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { AgentIcon } from '@/features/agents/components/agent-icon';

import { listSkillAssignments, skillAssignmentsQueryKey, SkillApiError, updateSkillAssignment } from '../api';

export function SkillAgentToggles({ name }: { name: string }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: skillAssignmentsQueryKey,
    queryFn: ({ signal }) => listSkillAssignments(signal),
  });
  const mutationKey = ['skill-assignment', name];
  const isPending = useIsMutating({ mutationKey }) > 0;
  const mutation = useMutation({
    mutationKey,
    mutationFn: ({ id, assigned }: { id: string; assigned: boolean }) => updateSkillAssignment(name, id, assigned),
    onSuccess: (assignment) => {
      queryClient.setQueryData<SkillAssignments>(skillAssignmentsQueryKey, (current) => current && ({
        ...current,
        skills: current.skills.map((skill) => (skill.name === assignment.name ? assignment : skill)),
      }));
    },
    onError: (error) => {
      toast.error(t(error instanceof SkillApiError && error.code === 'SKILL_LINK_CONFLICT'
        ? 'skills.linkConflict'
        : 'skills.assignmentError'));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: skillAssignmentsQueryKey }),
  });

  if (query.isPending) {
    return <Skeleton className="h-7 w-16" />;
  }
  if (query.isError) {
    return (
      <Button
        variant="ghost"
        onClick={() => {
          void query.refetch();
        }}
      >
        {t('common.retry')}
      </Button>
    );
  }
  if (query.data.agents.length === 0) {
    return <span className="text-xs text-muted-foreground">{t('skills.noAgents')}</span>;
  }
  const agentIds = query.data.skills.find((skill) => skill.name === name)?.agentIds ?? [];
  return (
    <ToggleGroup
      multiple
      value={agentIds}
      disabled={isPending}
      aria-busy={isPending}
      aria-label={t('skills.assignTitle', { name })}
      onValueChange={(next) => {
        const id = query.data.agents.find((agent) => next.includes(agent.id) !== agentIds.includes(agent.id))?.id;
        if (id && !isPending) {
          mutation.mutate({ id, assigned: next.includes(id) });
        }
      }}
    >
      {query.data.agents.map((agent) => (
        <ToggleGroupItem
          key={agent.id}
          value={agent.id}
          aria-label={t('skills.assignAgentAria', { agent: agent.name, name })}
          className="
            size-7 p-0
            disabled:opacity-100
          "
        >
          <AgentIcon
            icon={agent.icon}
            monochrome={!agentIds.includes(agent.id)}
            className="size-4 rounded-none bg-transparent"
          />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
