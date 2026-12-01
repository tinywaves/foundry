import { useQuery } from '@tanstack/react-query';
import { WrenchIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';

import { Empty } from '@/components/empty';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import { getSkill, SkillApiError, skillQueryKey } from './api';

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
      <div className="flex flex-col gap-6 p-6" aria-busy="true">
        <Skeleton className="h-12 w-64 max-w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }
  if (query.isError) {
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

  const skill = query.data;
  return (
    <div
      className="
        min-h-0 flex-1 overflow-y-auto p-4
        md:p-6
      "
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
        <header className="flex items-start gap-3">
          <div
            className="
              flex size-12 shrink-0 items-center justify-center rounded-lg
              border bg-muted/40
            "
          >
            <WrenchIcon
              aria-hidden="true"
              className="size-6 text-muted-foreground"
            />
          </div>
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl font-semibold wrap-anywhere">{skill.name}</h1>
            <p
              className="
                text-sm wrap-anywhere whitespace-pre-wrap text-muted-foreground
              "
            >
              {skill.description}
            </p>
          </div>
        </header>
        <section className="flex flex-col gap-3" aria-labelledby="skill-content-title">
          <div className="flex items-baseline gap-2">
            <h2 id="skill-content-title" className="text-sm font-medium">{t('skills.content')}</h2>
            <span className="font-mono text-xs text-muted-foreground">SKILL.md</span>
          </div>
          <div className="flex min-h-24 flex-col rounded-lg border">
            {skill.content.trim()
              ? (
                  <pre
                    className="
                      p-4 font-mono text-sm wrap-anywhere whitespace-pre-wrap
                    "
                  >
                    {skill.content}
                  </pre>
                )
              : (
                  <Empty
                    title={t('skills.noContent')}
                    className="py-4"
                  />
                )}
          </div>
        </section>
      </div>
    </div>
  );
}
