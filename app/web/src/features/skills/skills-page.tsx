import { PageHeaderActions } from '@/app/page-header-actions';
import { Empty } from '@/components/empty';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuery } from '@tanstack/react-query';
import { WrenchIcon, ChevronRightIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { listSkills, skillsQueryKey } from './api';
import { CreateSkillDialog } from './components/create-skill-dialog';
import { NewSkillMenu } from './components/new-skill-menu';

export function SkillsPage() {
  const { t } = useTranslation();
  const [isCreating, setIsCreating] = useState(false);
  const query = useQuery({
    queryKey: skillsQueryKey,
    queryFn: ({ signal }) => listSkills(signal),
  });

  return (
    <>
      <PageHeaderActions>
        <NewSkillMenu
          onCreateManually={() => {
            setIsCreating(true);
          }}
        />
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
          <ul className="divide-y rounded-lg border">
            {query.data.map((skill) => (
              <li key={skill.name}>
                <Link
                  to={`/library/skills/${encodeURIComponent(skill.name)}`}
                  className="
                    flex items-center gap-3 rounded-md p-3
                    hover:bg-muted
                    focus-visible:outline-2 focus-visible:outline-ring
                  "
                >
                  <WrenchIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{skill.name}</div>
                    <p className="truncate text-xs text-muted-foreground">{skill.description}</p>
                  </div>
                  <ChevronRightIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {isCreating && (
        <CreateSkillDialog
          onClose={() => {
            setIsCreating(false);
          }}
        />
      )}
    </>
  );
}
