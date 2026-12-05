import type { Skill } from '@dhzh/foundry-shared';
import type { HTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { cn } from '@/lib/utils';

export function SkillListRow({
  skill,
  to,
  isSelected = false,
  leading,
  secondary,
  trailing,
  className,
  ...props
}: {
  skill: Pick<Skill, 'name' | 'description'>;
  to?: string;
  isSelected?: boolean;
  leading?: ReactNode;
  secondary?: ReactNode;
  trailing?: ReactNode;
  className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'>) {
  const content = (
    <>
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <span className="min-w-0 truncate font-medium">{skill.name}</span>
        <span className="min-w-0 flex-1 basis-0 truncate text-muted-foreground">{skill.description}</span>
      </div>
      {secondary}
    </>
  );

  return (
    <div
      role="listitem"
      data-selected={isSelected || undefined}
      className={cn(
        `
          group flex min-h-9 items-center rounded-md px-2 transition-colors
          hover:bg-muted/50
          has-aria-expanded:bg-muted/50
          data-selected:bg-muted/50
        `,
        className,
      )}
      {...props}
    >
      {leading}
      {to
        ? (
            <Link
              to={to}
              className="
                flex min-w-0 flex-1 flex-col gap-1 rounded-sm
                focus-visible:outline-2 focus-visible:outline-ring
              "
            >
              {content}
            </Link>
          )
        : (
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {content}
            </div>
          )}
      {trailing}
    </div>
  );
}
