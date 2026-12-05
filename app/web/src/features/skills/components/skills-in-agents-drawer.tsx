import { useQuery } from '@tanstack/react-query';
import { BotIcon, WrenchIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Empty } from '@/components/empty';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { agentSkillsQueryKey, listAgents, listInstalledAgentSkills } from '@/features/agents/api';
import { AgentIcon } from '@/features/agents/components/agent-icon';
import { agentsQueryKey } from '@/features/agents/state/use-agents';

import { SkillListRow } from './skill-list-row';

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
      <SheetContent className="data-[side=right]:sm:max-w-2xl">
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
      className="min-h-0 flex-1 overflow-y-auto"
    >
      {query.data.map((skill) => (
        <SkillListRow key={skill.directoryName} skill={skill} />
      ))}
    </div>
  );
}
