import { PageHeaderActions } from '@/app/page-header-actions';
import { Empty } from '@/components/empty';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useIsMutating, useQuery } from '@tanstack/react-query';
import { ListChecksIcon, WrenchIcon } from 'lucide-react';
import { useState } from 'react';
import type { Skill } from '@dhzh/foundry-shared';
import { useTranslation } from 'react-i18next';

import {
  batchAssignmentMutationKey,
  batchDeleteMutationKey,
  listSkills,
  skillsQueryKey,
} from './api';
import { CreateSkillDialog } from './components/create-skill-dialog';
import { NewSkillMenu } from './components/new-skill-menu';
import { SkillListItem } from './components/skill-list-item';
import { DeleteSkillDialog } from './components/delete-skill-dialog';
import { AssignSkillDialog } from './components/assign-skill-dialog';
import { BatchAssignSkillsPopover } from './components/batch-assign-skills-popover';
import { SkillsInAgentsDrawer } from './components/skills-in-agents-drawer';

export function SkillsPage() {
  const { t } = useTranslation();
  const [isCreating, setIsCreating] = useState(false);
  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
  const [deletingSkill, setDeletingSkill] = useState<Skill | null>(null);
  const [assigningSkill, setAssigningSkill] = useState<Skill | null>(null);
  const [selectedNames, setSelectedNames] = useState<string[]>([]);
  const isBatchAssigning = useIsMutating({ mutationKey: batchAssignmentMutationKey }) > 0;
  const isBatchDeleting = useIsMutating({ mutationKey: batchDeleteMutationKey }) > 0;
  const isBatchBusy = isBatchAssigning || isBatchDeleting;
  const query = useQuery({
    queryKey: skillsQueryKey,
    queryFn: ({ signal }) => listSkills(signal),
  });
  const selectedSkills = query.isSuccess ? query.data.filter((skill) => selectedNames.includes(skill.name)) : [];
  const isAllSelected = query.isSuccess && query.data.length > 0 && selectedSkills.length === query.data.length;
  const selectAllLabel = t(isAllSelected ? 'skills.deselectAll' : 'skills.selectAll');

  return (
    <>
      <PageHeaderActions>
        {selectedSkills.length > 0 && (
          <BatchAssignSkillsPopover
            names={selectedSkills.map((skill) => skill.name)}
            onAssigned={() => setSelectedNames([])}
            onDeleted={(remainingNames) => setSelectedNames(remainingNames)}
          />
        )}
        <Button
          type="button"
          variant="outline"
          className="max-sm:size-7 max-sm:p-0"
          title={selectAllLabel}
          aria-pressed={isAllSelected}
          disabled={isBatchBusy || !query.isSuccess || query.data.length === 0}
          onClick={() => {
            if (query.isSuccess) {
              setSelectedNames(isAllSelected ? [] : query.data.map((skill) => skill.name));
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
        <NewSkillMenu
          onCreateManually={() => {
            setIsCreating(true);
          }}
        />
        <SkillsInAgentsDrawer />
      </PageHeaderActions>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
        {query.isPending && <Skeleton className="h-16 w-full" />}
        {query.isError && (
          <div
            role="alert"
            className="flex flex-1 flex-col items-center justify-center"
          >
            <Empty
              icon={WrenchIcon}
              title={t('skills.loadError')}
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
          <Empty icon={WrenchIcon} title={t('skills.emptyTitle')} description={t('skills.emptyDescription')} />
        )}
        {query.isSuccess && query.data.length > 0 && (
          <div role="list">
            {query.data.map((skill) => (
              <SkillListItem
                key={skill.name}
                skill={skill}
                isSelected={selectedNames.includes(skill.name)}
                selectionDisabled={isBatchBusy}
                onSelectedChange={(selected) => {
                  setSelectedNames((current) => (selected ? [...current, skill.name] : current.filter((name) => name !== skill.name)));
                }}
                onEdit={() => setEditingSkill(skill)}
                onDelete={() => setDeletingSkill(skill)}
                onAssign={() => setAssigningSkill(skill)}
              />
            ))}
          </div>
        )}
      </div>
      {isCreating && (
        <CreateSkillDialog
          onClose={() => {
            setIsCreating(false);
          }}
        />
      )}
      {editingSkill && <CreateSkillDialog skill={editingSkill} onClose={() => setEditingSkill(null)} />}
      {deletingSkill && <DeleteSkillDialog skill={deletingSkill} onClose={() => setDeletingSkill(null)} />}
      {assigningSkill && <AssignSkillDialog skill={assigningSkill} onClose={() => setAssigningSkill(null)} />}
    </>
  );
}
