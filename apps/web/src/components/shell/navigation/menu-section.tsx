import { useState } from 'react';
import type { ReactNode } from 'react';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import type { IconSvgElement } from '@hugeicons/react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '#components/ui/collapsible';
import { SidebarMenuButton, SidebarMenuSub } from '#components/ui/sidebar';

export function MenuSection({ label, icon, active, children }: {
  label: string;
  icon: IconSvgElement;
  active?: boolean;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(true);
  return (
    <Collapsible
      render={<li />}
      open={expanded}
      className="group/section"
      onOpenChange={setExpanded}
    >
      <CollapsibleTrigger render={<SidebarMenuButton isActive={active && !expanded} />}>
        <HugeiconsIcon icon={icon} aria-hidden="true" strokeWidth={1.8} />
        <span>{label}</span>
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          aria-hidden="true"
          strokeWidth={2}
          className="
            ml-auto size-3.5! text-muted-foreground transition-transform
            duration-150
            group-data-open/section:rotate-90
            motion-reduce:transition-none
          "
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <SidebarMenuSub>{children}</SidebarMenuSub>
      </CollapsibleContent>
    </Collapsible>
  );
}
