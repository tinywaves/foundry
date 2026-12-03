import { BotIcon } from 'lucide-react';
import agentIcons from 'virtual:agent-icons';

import { cn } from '@/lib/utils';

export function AgentIcon({
  icon,
  monochrome = false,
  className,
}: {
  icon: string;
  monochrome?: boolean;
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
        monochrome && 'text-muted-foreground',
        className,
      )}
    >
      {iconConfig
        ? (
            <>
              <span
                hidden={!monochrome}
                className="
                  size-4
                  [&_svg]:size-full
                "
                // eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- Trusted SVG from the bundled Lobe package, never user input.
                dangerouslySetInnerHTML={{ __html: iconConfig.monochromeSvg }}
              />
              <img
                hidden={monochrome}
                src={iconConfig.src}
                alt=""
                draggable={false}
                className={cn('size-4', iconConfig.invertInDark && 'dark:invert')}
              />
            </>
          )
        : <BotIcon className="size-4" />}
    </div>
  );
}
