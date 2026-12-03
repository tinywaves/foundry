import { useQuery } from '@tanstack/react-query';
import { WrenchIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';

import { Empty } from '@/components/empty';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import { getSkill, SkillApiError, skillQueryKey } from './api';
import { SkillWorkspace } from './components/skill-workspace';

export function SkillDetailPage() {
  const { t } = useTranslation();
  const { name = '' } = useParams();
  const query = useQuery({
    queryKey: skillQueryKey(name),
    queryFn: ({ signal }) => getSkill(name, signal),
    retry: (count, error) => !(error instanceof SkillApiError && error.code === 'SKILL_NOT_FOUND') && count < 2,
  });

  if (query.isPending) {
    return (
      <div
        className="flex min-h-0 flex-1 flex-col gap-4 p-4"
        aria-busy="true"
      >
        <Skeleton className="h-7 w-48" />
        <Skeleton className="min-h-24 flex-1" />
      </div>
    );
  }
  if (query.isError && query.data === undefined) {
    const isMissing = query.error instanceof SkillApiError && query.error.code === 'SKILL_NOT_FOUND';
    return (
      <div
        role="alert"
        className="flex flex-1 flex-col items-center justify-center p-4"
      >
        <Empty
          icon={WrenchIcon}
          title={t(isMissing ? 'skills.notFound' : 'skills.loadError')}
          className="flex-none"
        />
        <div className="flex gap-2">
          <Button variant="outline" render={<Link to="/library/skills" />}>
            {t('skills.backToSkills')}
          </Button>
          {!isMissing && (
            <Button
              onClick={() => {
                void query.refetch();
              }}
            >
              {t('common.retry')}
            </Button>
          )}
        </div>
      </div>
    );
  }

  return <SkillWorkspace key={query.data.name} skill={query.data} />;
}
