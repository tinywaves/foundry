import { BotIcon } from 'lucide-react';
import agentIcons from 'virtual:agent-icons';

import { cn } from '@/lib/utils';

export function AgentIcon({
  icon,
  className,
}: {
  icon: string;
  className?: string;
}) {
  const iconConfig = agentIcons[icon];

  return (
    <div
      aria-hidden="true"
      className={cn(
        `
          flex size-8 shrink-0 items-center justify-center rounded-md bg-muted
          text-foreground
        `,
        className,
      )}
    >
      {iconConfig
        ? (
            <img
              src={iconConfig.src}
              alt=""
              draggable={false}
              className={cn('size-4', iconConfig.invertInDark && 'dark:invert')}
            />
          )
        : <BotIcon className="size-4" />}
    </div>
  );
}
