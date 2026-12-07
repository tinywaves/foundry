import type { Agent, AgentSkillSummary } from '@dhzh/foundry-shared';
import { getAgentSkillBringInBlockReason } from '@dhzh/foundry-shared';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BotIcon,
  EllipsisIcon,
  FolderOpenIcon,
  ListChecksIcon,
  LoaderCircleIcon,
  PackagePlusIcon,
  Trash2Icon,
  WrenchIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { Empty } from '@/components/empty';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AgentApiError,
  agentSkillsQueryKey,
  batchInstalledSkillsMutationKey,
  bringInAgentSkill,
  deleteInstalledAgentSkill,
  listAgents,
  listInstalledAgentSkills,
} from '@/features/agents/api';
import { AgentIcon } from '@/features/agents/components/agent-icon';
import { agentsQueryKey } from '@/features/agents/state/use-agents';
import { openPath } from '@/lib/open-path';

import { skillAssignmentsQueryKey, skillsQueryKey } from '../api';
import { importErrorKeys } from '../import-error-keys';
import { BatchInstalledSkillsPopover } from './batch-installed-skills-popover';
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
              <AgentSkillsTab
                key={activeAgent.id}
                agents={agents}
                agentId={activeAgent.id}
                enabled={isOpen}
              />
            </Tabs>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function AgentSkillsTab({
  agents,
  agentId,
  enabled,
}: {
  agents: Agent[];
  agentId: string;
  enabled: boolean;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [selectedNames, setSelectedNames] = useState<string[]>([]);
  const [deletingSkill, setDeletingSkill] = useState<AgentSkillSummary | null>(null);
  const query = useQuery({
    queryKey: agentSkillsQueryKey(agentId),
    queryFn: ({ signal }) => listInstalledAgentSkills(agentId, signal),
    enabled,
  });
  const openOrigin = useMutation({
    mutationFn: openPath,
    onError: () => toast.error(t('skills.openOriginError')),
  });
  const bringIn = useMutation({
    mutationFn: (skill: AgentSkillSummary) => bringInAgentSkill(agentId, skill.directoryName),
    onSuccess: (_, skill) => {
      toast.success(t('skills.bringInSuccess', { name: skill.name }));
      void queryClient.invalidateQueries({ queryKey: agentSkillsQueryKey(agentId) });
      void queryClient.invalidateQueries({ queryKey: skillsQueryKey });
    },
    onError: (error) => toast.error(t(bringInErrorKey(error))),
  });
  const remove = useMutation({
    mutationFn: (skill: AgentSkillSummary) => deleteInstalledAgentSkill(agentId, skill.directoryName),
    onSuccess: (_, skill) => {
      toast.success(t('skills.deleteInstalledSuccess', { name: skill.name }));
      setDeletingSkill(null);
      void queryClient.invalidateQueries({ queryKey: agentSkillsQueryKey(agentId) });
      void queryClient.invalidateQueries({ queryKey: skillAssignmentsQueryKey });
      void queryClient.invalidateQueries({ queryKey: skillsQueryKey });
    },
    onError: () => toast.error(t('skills.deleteInstalledError')),
  });
  const isBatchMutating = useIsMutating({
    mutationKey: batchInstalledSkillsMutationKey(agentId),
  }) > 0;
  const selectedSkills = query.isSuccess
    ? query.data.filter((skill) => selectedNames.includes(skill.directoryName))
    : [];
  const isAllSelected = query.isSuccess
    && query.data.length > 0
    && selectedSkills.length === query.data.length;
  const selectAllLabel = t(isAllSelected ? 'skills.deselectAll' : 'skills.selectAll');
  const isSelectionDisabled = bringIn.isPending || remove.isPending || isBatchMutating;

  return (
    <>
      <div className="flex items-center gap-2">
        <TabsList
          aria-label={t('skills.inAgents')}
          className="grid h-7 min-w-0 flex-1 grid-cols-2"
        >
          {agents.map((agent) => (
            <TabsTrigger
              key={agent.id}
              value={agent.id}
              className="w-full"
            >
              <AgentIcon
                icon={agent.icon}
                monochrome={agentId !== agent.id}
                className="size-4 rounded-none bg-transparent"
              />
              <span>{agent.name}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        {selectedSkills.length > 0 && (
          <BatchInstalledSkillsPopover
            agentId={agentId}
            skills={selectedSkills}
            disabled={isSelectionDisabled}
            onSelectionChange={setSelectedNames}
          />
        )}
        <Button
          type="button"
          variant="outline"
          className="max-sm:w-7 max-sm:px-0"
          title={selectAllLabel}
          aria-pressed={isAllSelected}
          disabled={isSelectionDisabled || !query.isSuccess || query.data.length === 0}
          onClick={() => {
            if (query.isSuccess) {
              setSelectedNames(isAllSelected
                ? []
                : query.data.map((skill) => skill.directoryName));
            }
          }}
        >
          <ListChecksIcon />
          <span
            className="
              sr-only
              sm:not-sr-only
            "
          >
            {selectAllLabel}
          </span>
        </Button>
      </div>
      <TabsContent value={agentId} className="flex flex-col">
        {query.isPending && (
          <div className="flex flex-col gap-2" aria-busy="true">
            {[0, 1, 2].map((row) => <Skeleton key={row} className="h-9 w-full" />)}
          </div>
        )}
        {query.isError && (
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
        )}
        {query.isSuccess && query.data.length === 0 && (
          <Empty
            icon={WrenchIcon}
            title={t('skills.inAgentsEmptyTitle')}
            description={t('skills.inAgentsEmptyDescription')}
          />
        )}
        {query.isSuccess && query.data.length > 0 && (
          <div
            role="list"
            className="
              -mr-4 min-h-0 flex-1 divide-y divide-border overflow-y-auto pr-4
            "
          >
            {query.data.map((skill) => (
              <InstalledSkillRow
                key={skill.directoryName}
                skill={skill}
                isSelected={selectedNames.includes(skill.directoryName)}
                selectionDisabled={isSelectionDisabled}
                isOpening={openOrigin.isPending && openOrigin.variables === skill.originPath}
                isBringingIn={bringIn.isPending && bringIn.variables.directoryName === skill.directoryName}
                isDeleting={remove.isPending && remove.variables.directoryName === skill.directoryName}
                onSelectedChange={(selected) => {
                  setSelectedNames((current) => (selected
                    ? [...current, skill.directoryName]
                    : current.filter((name) => name !== skill.directoryName)));
                }}
                onOpenOrigin={() => {
                  if (skill.originPath) {
                    openOrigin.mutate(skill.originPath);
                  }
                }}
                onBringIn={() => {
                  bringIn.mutate(skill);
                }}
                onDelete={() => {
                  setDeletingSkill(skill);
                }}
              />
            ))}
          </div>
        )}
      </TabsContent>
      {deletingSkill && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !remove.isPending) {
              setDeletingSkill(null);
            }
          }}
        >
          <DialogContent showCloseButton={false}>
            <DialogHeader>
              <DialogTitle>{t('skills.deleteInstalledTitle')}</DialogTitle>
              <DialogDescription>
                <Trans
                  i18nKey="skills.deleteInstalledDescription"
                  values={{ name: deletingSkill.name }}
                  components={{
                    skillName: (
                      <code
                        className="
                          rounded-sm bg-muted px-1 py-0.5 font-mono
                          wrap-anywhere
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
                disabled={remove.isPending}
                onClick={() => {
                  setDeletingSkill(null);
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={remove.isPending}
                onClick={() => {
                  remove.mutate(deletingSkill);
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

function InstalledSkillRow({
  skill,
  isSelected,
  selectionDisabled,
  isOpening,
  isBringingIn,
  isDeleting,
  onSelectedChange,
  onOpenOrigin,
  onBringIn,
  onDelete,
}: {
  skill: AgentSkillSummary;
  isSelected: boolean;
  selectionDisabled: boolean;
  isOpening: boolean;
  isBringingIn: boolean;
  isDeleting: boolean;
  onSelectedChange: (isSelected: boolean) => void;
  onOpenOrigin: () => void;
  onBringIn: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const bringInBlockReason = getAgentSkillBringInBlockReason(skill);
  const isBringInBlocked = bringInBlockReason !== undefined;
  const bringInBlockedLabel = bringInBlockReason === 'invalid-name'
    ? t('skills.bringInInvalidName')
    : t('skills.bringInNameMismatch');
  return (
    <ContextMenu>
      <ContextMenuTrigger
        render={(
          <SkillListRow
            skill={skill}
            isSelected={isSelected}
            className={skill.originPath ? 'py-1.5' : undefined}
            leading={(
              <div
                className="
                  flex w-8 shrink-0 items-center overflow-hidden
                  md:w-0
                  md:group-focus-within:w-8
                  md:group-hover:w-8
                  md:group-data-selected:w-8
                  [@media(hover:none)]:w-8
                "
              >
                <Checkbox
                  checked={isSelected}
                  disabled={selectionDisabled}
                  onCheckedChange={onSelectedChange}
                  aria-label={t('skills.selectAria', { name: skill.name })}
                  className="
                    opacity-0
                    group-focus-within:opacity-100
                    group-hover:opacity-100
                    focus-visible:opacity-100
                    max-md:opacity-100
                    data-checked:opacity-100
                    [@media(hover:none)]:opacity-100
                  "
                />
              </div>
            )}
            secondary={skill.originPath && (
              <div className="flex min-w-0">
                <button
                  type="button"
                  disabled={isOpening}
                  className="
                    inline-flex w-fit max-w-full min-w-0 items-center gap-1
                    rounded-sm font-mono text-[11px] text-muted-foreground
                    hover:text-foreground hover:underline
                    focus-visible:outline-2 focus-visible:outline-ring
                    disabled:opacity-60
                  "
                  aria-label={t('skills.openOriginAria', { path: skill.originPath })}
                  title={skill.originPath}
                  onClick={onOpenOrigin}
                >
                  <FolderOpenIcon className="size-3 shrink-0" />
                  <span className="min-w-0 truncate">{skill.originPath}</span>
                </button>
              </div>
            )}
            trailing={!isSelected && (
              <div
                className="
                  ml-2 flex w-9 shrink-0 justify-end overflow-hidden
                  md:w-0
                  md:group-focus-within:w-9
                  md:group-hover:w-9
                  md:group-has-aria-expanded:w-9
                  [@media(hover:none)]:w-9
                "
              >
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={(
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="shrink-0 text-muted-foreground"
                        aria-label={t('skills.actionsAria', { name: skill.name })}
                      />
                    )}
                  >
                    <EllipsisIcon />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-40">
                    {!skill.isManaged && (
                      <DropdownMenuItem
                        disabled={isBringInBlocked || isBringingIn}
                        title={isBringInBlocked ? bringInBlockedLabel : undefined}
                        className={isBringInBlocked
                          ? 'data-disabled:pointer-events-auto'
                          : undefined}
                        onClick={onBringIn}
                      >
                        <PackagePlusIcon />
                        <span>{t('skills.bringIn')}</span>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      variant="destructive"
                      disabled={isBringingIn || isDeleting}
                      onClick={onDelete}
                    >
                      <Trash2Icon />
                      <span>{t('skills.deleteInstalled')}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          />
        )}
      />
      {!isSelected && (
        <ContextMenuContent>
          {!skill.isManaged && (
            <ContextMenuItem
              disabled={isBringInBlocked || isBringingIn}
              title={isBringInBlocked ? bringInBlockedLabel : undefined}
              className={isBringInBlocked
                ? 'data-disabled:pointer-events-auto'
                : undefined}
              onClick={onBringIn}
            >
              <PackagePlusIcon />
              <span>{t('skills.bringIn')}</span>
            </ContextMenuItem>
          )}
          <ContextMenuItem
            variant="destructive"
            disabled={isBringingIn || isDeleting}
            onClick={onDelete}
          >
            <Trash2Icon />
            <span>{t('skills.deleteInstalled')}</span>
          </ContextMenuItem>
        </ContextMenuContent>
      )}
    </ContextMenu>
  );
}

function bringInErrorKey(error: unknown): string {
  if (!(error instanceof AgentApiError)) {
    return 'skills.bringInError';
  }
  if (error.code === 'SKILL_LINK_CONFLICT') {
    return 'skills.linkConflict';
  }
  if (error.code === 'SKILL_ALREADY_MANAGED') {
    return 'skills.bringInManaged';
  }
  return importErrorKeys[error.code] ?? 'skills.bringInError';
}
