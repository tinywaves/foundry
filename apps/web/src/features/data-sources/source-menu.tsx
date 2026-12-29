import { Menu } from '@base-ui/react/menu';
import type { SourceStatus } from '@foundry/contracts';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import Tick02Icon from '@hugeicons/core-free-icons/Tick02Icon';
import UnfoldMoreIcon from '@hugeicons/core-free-icons/UnfoldMoreIcon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { cn } from '#lib/utils';
import { sourceTypes } from './source-types';

const popup = `
  shadcn max-h-(--available-height) overflow-y-auto rounded-lg bg-popover p-1
  text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-hidden
`;
const item = `
  flex min-h-7 cursor-default items-center justify-between gap-2 rounded-md
  px-2 py-1 text-xs/relaxed whitespace-nowrap outline-hidden select-none
  data-highlighted:bg-accent data-highlighted:text-accent-foreground
  data-popup-open:bg-accent
`;

export function SourceMenu({ status, disabled, onSwitch, onAdd }: {
  status: SourceStatus;
  disabled: boolean;
  onSwitch: (id: string) => void;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  const valueId = useId();
  const items = status.sources.map(({ id, name, config, from }) => ({
    id,
    icon: sourceTypes[from].icon,
    label: config.databaseId && status.sources.some((source) => source.id !== id && source.name === name)
      ? `${name} · ${config.databaseId.slice(-8)}`
      : name,
  }));
  const active = items.find(({ id }) => id === status.active);
  return (
    <Menu.Root>
      <Menu.Trigger
        render={<Button variant="outline" />}
        disabled={disabled}
        aria-label={t('sources.title')}
        aria-describedby={valueId}
        className="
          w-40 justify-between gap-1.5 border-input bg-input/20 font-normal
        "
      >
        {active?.icon}
        <span id={valueId} className="flex-1 truncate text-left">{active?.label}</span>
        <HugeiconsIcon icon={UnfoldMoreIcon} className="text-muted-foreground" strokeWidth={2} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="isolate z-50" align="end" sideOffset={4}>
          <Menu.Popup className={cn(popup, 'w-(--anchor-width)')}>
            <Menu.RadioGroup
              value={status.active}
              onValueChange={(id) => {
                if (id !== status.active) {
                  onSwitch(id);
                }
              }}
            >
              {items.map(({ id, icon, label }) => (
                <Menu.RadioItem key={id} value={id} closeOnClick className={item}>
                  {icon}
                  <span className="flex-1 truncate">{label}</span>
                  <Menu.RadioItemIndicator className="shrink-0">
                    <HugeiconsIcon icon={Tick02Icon} className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  </Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
            <Menu.Separator className="my-1 h-px bg-border" />
            <Menu.SubmenuRoot>
              <Menu.SubmenuTrigger className={item}>
                {t('sources.addSource')}
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  className="size-3.5 text-muted-foreground"
                  aria-hidden="true"
                />
              </Menu.SubmenuTrigger>
              <Menu.Portal>
                <Menu.Positioner className="isolate z-50" sideOffset={8} alignOffset={-4}>
                  <Menu.Popup className={popup}>
                    <Menu.Item className={item} onClick={onAdd}>
                      {sourceTypes['cloudflare-d1'].icon}
                      {sourceTypes['cloudflare-d1'].name}
                    </Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
