import type { Skill } from '@dhzh/foundry-shared';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { cn } from '@/lib/utils';

export function SkillListRow({
  skill,
  to,
  isSelected = false,
  leading,
  trailing,
  className,
}: {
  skill: Pick<Skill, 'name' | 'description'>;
  to?: string;
  isSelected?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  className?: string;
}) {
  const content = (
    <>
      <span className="min-w-0 truncate font-medium">{skill.name}</span>
      <span className="min-w-0 flex-1 basis-0 truncate text-muted-foreground">{skill.description}</span>
    </>
  );

  return (
    <div
      role="listitem"
      data-selected={isSelected || undefined}
      className={cn(
        `
          group flex h-9 items-center rounded-md px-2 transition-colors
          hover:bg-muted/50
          has-aria-expanded:bg-muted/50
          data-selected:bg-muted/50
        `,
        className,
      )}
    >
      {leading}
      {to
        ? (
            <Link
              to={to}
              className="
                flex min-w-0 flex-1 items-center gap-2 rounded-sm text-sm
                focus-visible:outline-2 focus-visible:outline-ring
              "
            >
              {content}
            </Link>
          )
        : (
            <div className="flex min-w-0 flex-1 items-center gap-2 text-sm">
              {content}
            </div>
          )}
      {trailing}
    </div>
  );
}
