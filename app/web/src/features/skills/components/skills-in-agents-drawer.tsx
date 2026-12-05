import type { AgentSkillSummary } from '@dhzh/foundry-shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { BotIcon, FolderOpenIcon, WrenchIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { Empty } from '@/components/empty';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  agentSkillsQueryKey,
  listAgents,
  listInstalledAgentSkills,
} from '@/features/agents/api';
import { AgentIcon } from '@/features/agents/components/agent-icon';
import { agentsQueryKey } from '@/features/agents/state/use-agents';
import { openPath } from '@/lib/open-path';

export function SkillsInAgentsDrawer() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const agentsQuery = useQuery({
    queryKey: agentsQueryKey,
    queryFn: ({ signal }) => listAgents(signal),
    enabled: isOpen,
  });
  const agents = (agentsQuery.data ?? []).filter(({ capabilities }) => capabilities.skills);
  const activeAgent = agents.find(({ id }) => id === selectedAgentId)
    ?? agents.find(({ id }) => id === 'chatgpt')
    ?? agents.at(0);

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        if (!open) {
          setSelectedAgentId(null);
        }
      }}
    >
      <SheetTrigger
        render={(
          <Button
            type="button"
            variant="outline"
            className="max-sm:size-7 max-sm:p-0"
            title={t('skills.inAgents')}
          />
        )}
      >
        <BotIcon />
        <span
          className="
            sr-only
            sm:not-sr-only
          "
        >
          {t('skills.inAgents')}
        </span>
      </SheetTrigger>
      <SheetContent
        className="
          data-[side=right]:w-full
          data-[side=right]:sm:w-3/4 data-[side=right]:sm:max-w-none
        "
      >
        <SheetHeader className="pr-12">
          <SheetTitle>{t('skills.inAgents')}</SheetTitle>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pb-4">
          {agentsQuery.isPending && (
            <div className="flex flex-col gap-2" aria-busy="true">
              <Skeleton className="h-8 w-full" />
              {[0, 1, 2].map((row) => <Skeleton key={row} className="h-9 w-full" />)}
            </div>
          )}
          {agentsQuery.isError && (
            <div
              role="alert"
              className="flex flex-1 flex-col items-center justify-center"
            >
              <Empty
                icon={WrenchIcon}
                title={t('skills.inAgentsLoadError')}
                className="flex-none"
              />
              <Button
                variant="outline"
                onClick={() => {
                  void agentsQuery.refetch();
                }}
              >
                {t('common.retry')}
              </Button>
            </div>
          )}
          {agentsQuery.isSuccess && agents.length === 0 && (
            <Empty icon={WrenchIcon} title={t('skills.noAgents')} />
          )}
          {agentsQuery.isSuccess && activeAgent && (
            <Tabs
              value={activeAgent.id}
              onValueChange={(value) => {
                if (typeof value === 'string') {
                  setSelectedAgentId(value);
                }
              }}
              className="flex min-h-0 flex-1 flex-col gap-3"
            >
              <TabsList
                aria-label={t('skills.inAgents')}
                className="grid w-full grid-cols-2"
              >
                {agents.map((agent) => (
                  <TabsTrigger
                    key={agent.id}
                    value={agent.id}
                    className="w-full"
                  >
                    <AgentIcon
                      icon={agent.icon}
                      monochrome={activeAgent.id !== agent.id}
                      className="size-4 rounded-none bg-transparent"
                    />
                    <span>{agent.name}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
              <TabsContent value={activeAgent.id} className="flex flex-col">
                <AgentInstalledSkills agentId={activeAgent.id} enabled={isOpen} />
              </TabsContent>
            </Tabs>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function AgentInstalledSkills({ agentId, enabled }: { agentId: string; enabled: boolean }) {
  const { t } = useTranslation();
  const query = useQuery({
    queryKey: agentSkillsQueryKey(agentId),
    queryFn: ({ signal }) => listInstalledAgentSkills(agentId, signal),
    enabled,
  });
  const openOrigin = useMutation({
    mutationFn: openPath,
    onError: () => toast.error(t('skills.openOriginError')),
  });

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        {[0, 1, 2].map((row) => <Skeleton key={row} className="h-9 w-full" />)}
      </div>
    );
  }
  if (query.isError) {
    return (
      <div
        role="alert"
        className="flex flex-1 flex-col items-center justify-center"
      >
        <Empty
          icon={WrenchIcon}
          title={t('skills.inAgentsLoadError')}
          className="flex-none"
        />
        <Button
          variant="outline"
          onClick={() => {
            void query.refetch();
          }}
        >
          {t('common.retry')}
        </Button>
      </div>
    );
  }
  if (query.data.length === 0) {
    return (
      <Empty
        icon={WrenchIcon}
        title={t('skills.inAgentsEmptyTitle')}
        description={t('skills.inAgentsEmptyDescription')}
      />
    );
  }
  return (
    <div
      role="list"
      className="min-h-0 flex-1 divide-y divide-border overflow-y-auto"
    >
      {query.data.map((skill) => (
        <InstalledSkillRow
          key={skill.directoryName}
          skill={skill}
          isOpening={openOrigin.isPending && openOrigin.variables === skill.originPath}
          onOpenOrigin={() => {
            if (skill.originPath) {
              openOrigin.mutate(skill.originPath);
            }
          }}
        />
      ))}
    </div>
  );
}

function InstalledSkillRow({
  skill,
  isOpening,
  onOpenOrigin,
}: {
  skill: AgentSkillSummary;
  isOpening: boolean;
  onOpenOrigin: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      role="listitem"
      className="
        flex min-h-9 flex-col justify-center gap-0.5 p-2 transition-colors
        hover:bg-muted/50
      "
    >
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <span className="min-w-0 truncate font-medium">{skill.name}</span>
        <span className="min-w-0 flex-1 basis-0 truncate text-muted-foreground">
          {skill.description}
        </span>
      </div>
      {skill.originPath && (
        <button
          type="button"
          disabled={isOpening}
          className="
            flex max-w-full min-w-0 items-center gap-1 self-start rounded-sm
            font-mono text-[11px] text-muted-foreground
            hover:text-foreground hover:underline
            focus-visible:outline-2 focus-visible:outline-ring
            disabled:opacity-60
          "
          aria-label={t('skills.openOriginAria', { path: skill.originPath })}
          title={skill.originPath}
          onClick={onOpenOrigin}
        >
          <FolderOpenIcon className="size-3 shrink-0" />
          <span className="truncate">{skill.originPath}</span>
        </button>
      )}
    </div>
  );
}
