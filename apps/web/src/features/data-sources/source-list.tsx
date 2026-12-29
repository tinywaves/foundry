import type { DataSource, SourceAction, SourceDetail, SourceStatus } from '@foundry/contracts';
import ArrowDown01Icon from '@hugeicons/core-free-icons/ArrowDown01Icon';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import BanIcon from '@hugeicons/core-free-icons/BanIcon';
import Delete02Icon from '@hugeicons/core-free-icons/Delete02Icon';
import Edit02Icon from '@hugeicons/core-free-icons/Edit02Icon';
import Loading02Icon from '@hugeicons/core-free-icons/Loading02Icon';
import PlugSocketIcon from '@hugeicons/core-free-icons/PlugSocketIcon';
import PlusSignIcon from '@hugeicons/core-free-icons/PlusSignIcon';
import Tick02Icon from '@hugeicons/core-free-icons/Tick02Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '#components/ui/collapsible';
import { Item, ItemActions, ItemGroup, ItemTitle } from '#components/ui/item';
import { Popover, PopoverContent, PopoverTrigger } from '#components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '#components/ui/tooltip';
import { sourceTypes } from './source-types';

export type Panel = { view: 'manage' | 'add' | 'repair' } | { view: 'edit'; entry: SourceDetail };

const icons = { test: PlugSocketIcon, edit: Edit02Icon, remove: Delete02Icon, switch: Tick02Icon, active: BanIcon };

function SourceActionButton(props: {
  nameId: string;
  disabled: boolean;
} & (
  | { action: 'edit' | 'test'; onClick: () => void }
  | { action: 'switch'; active: boolean; onClick: () => void }
  | { action: 'remove'; title: string; onConfirm: () => void }
)) {
  const { action, nameId, disabled } = props;
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const isActive = action === 'switch' && props.active;
  const displayAction = isActive ? 'active' : action;
  const label = t(`sources.${displayAction}`);
  const button = (
    <Button
      size="icon-sm"
      variant="ghost"
      aria-label={label}
      aria-describedby={nameId}
      disabled={disabled || isActive}
      focusableWhenDisabled={isActive && !disabled}
      className={action === 'remove'
        ? `
          text-muted-foreground
          hover:bg-destructive/10 hover:text-destructive
          focus-visible:text-destructive
          data-popup-open:text-destructive
        `
        : `
          text-muted-foreground
          not-aria-disabled:hover:text-foreground
          aria-disabled:cursor-not-allowed aria-disabled:opacity-50
        `}
      onClick={action === 'remove' ? undefined : props.onClick}
    />
  );
  const trigger = (
    <Tooltip disabled={disabled || isOpen}>
      <TooltipTrigger render={action === 'remove' ? <PopoverTrigger disabled={disabled} render={button} /> : button}>
        <HugeiconsIcon icon={icons[displayAction]} className="size-3.5" aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent role="tooltip">{label}</TooltipContent>
    </Tooltip>
  );
  if (action !== 'remove') {
    return trigger;
  }
  return (
    <Popover open={isOpen} onOpenChange={(open) => !disabled && setIsOpen(open)}>
      {trigger}
      <PopoverContent align="end" aria-label={props.title} className="gap-3 p-3">
        <p className="font-medium wrap-anywhere">{props.title}</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={disabled} onClick={() => setIsOpen(false)}>
            {t('providers.cancel')}
          </Button>
          <Button variant="destructive" disabled={disabled} aria-busy={disabled} onClick={props.onConfirm}>
            {disabled && (
              <HugeiconsIcon
                icon={Loading02Icon}
                className="animate-spin"
                aria-hidden="true"
              />
            )}
            <span>{label}</span>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function SourceTitle({ id, name }: { id: string; name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [truncated, setTruncated] = useState(false);
  useEffect(() => {
    const title = ref.current!;
    const observer = new ResizeObserver(() => setTruncated(title.scrollWidth > title.clientWidth));
    observer.observe(title);
    return () => observer.disconnect();
  }, [name]);
  return (
    <Tooltip disabled={!truncated}>
      <TooltipTrigger
        render={<ItemTitle ref={ref} />}
        id={id}
        tabIndex={truncated ? 0 : undefined}
        className="
          block max-w-full truncate rounded-xs outline-none
          focus-visible:ring-2 focus-visible:ring-ring
        "
      >
        {name}
      </TooltipTrigger>
      <TooltipContent role="tooltip" align="start" className="wrap-anywhere">{name}</TooltipContent>
    </Tooltip>
  );
}

function SourceDatabase({ entry }: { entry: DataSource }) {
  const isLocal = entry.from === 'local-sqlite';
  return (
    <Tooltip>
      <TooltipTrigger
        render={<span tabIndex={0} />}
        className="
          w-fit max-w-full cursor-help truncate rounded-xs font-mono
          text-[0.6875rem] text-muted-foreground outline-none
          focus-visible:ring-2 focus-visible:ring-ring
        "
      >
        {isLocal ? 'foundry.db' : entry.config.databaseId.slice(-8)}
      </TooltipTrigger>
      <TooltipContent
        role="tooltip"
        side="bottom"
        className="flex-col items-start"
      >
        <span>{sourceTypes[entry.from].name}</span>
        {!isLocal && <span className="font-mono wrap-anywhere">{entry.config.databaseId}</span>}
      </TooltipContent>
    </Tooltip>
  );
}

function AddSourceRow({ disabled, onAdd }: { disabled: boolean; onAdd: () => void }) {
  const { t } = useTranslation();
  const d1 = sourceTypes['cloudflare-d1'];
  return (
    <Collapsible
      disabled={disabled}
      className="group/add-source shrink-0 border-t"
    >
      <CollapsibleTrigger
        className="
          flex h-9 w-full items-center gap-2 px-2.5 text-xs font-medium
          text-muted-foreground transition-colors outline-none select-none
          hover:bg-muted/50 hover:text-foreground
          focus-visible:inset-ring-2 focus-visible:inset-ring-ring
          disabled:pointer-events-none disabled:opacity-50
          data-panel-open:text-foreground
        "
      >
        <HugeiconsIcon icon={PlusSignIcon} className="size-4" strokeWidth={1.8} aria-hidden="true" />
        {t('sources.addSource')}
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          className="
            mr-1.25 ml-auto size-3.5 text-muted-foreground transition-transform
            duration-150
            group-data-open/add-source:rotate-180
            motion-reduce:transition-none
          "
          strokeWidth={2}
          aria-hidden="true"
        />
      </CollapsibleTrigger>
      <CollapsibleContent
        className="
          h-(--collapsible-panel-height) overflow-hidden transition-[height]
          duration-150 ease-out
          data-ending-style:h-0
          data-starting-style:h-0
          motion-reduce:transition-none
        "
      >
        <div
          className="
            relative pr-1.75 pb-1.5 pl-6.5
            before:absolute before:top-0 before:left-4.5 before:h-3.5 before:w-2
            before:rounded-bl-md before:border-b before:border-l
            before:border-muted-foreground/35
          "
        >
          <Button
            variant="ghost"
            disabled={disabled}
            className="
              w-full justify-start gap-2 border-0 font-normal
              focus-visible:ring-inset
            "
            onClick={onAdd}
          >
            {d1.icon}
            {d1.name}
            <HugeiconsIcon
              icon={ArrowRight01Icon}
              className="ml-auto size-3.5 text-muted-foreground"
              aria-hidden="true"
            />
          </Button>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function SourceList({ status, busy, open, edit, run }: {
  status: SourceStatus;
  busy: boolean;
  open: (panel: Panel) => void;
  edit: (entry: DataSource) => void;
  run: (input: SourceAction) => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      className="
        flex min-h-0 flex-col overflow-hidden rounded-lg ring-1 ring-border
      "
    >
      <ItemGroup
        aria-label={t('sources.title')}
        className="
          grid min-h-0
          grid-cols-[auto_minmax(0,1fr)_minmax(4rem,max-content)_auto] gap-x-2
          gap-y-0 overflow-y-auto
        "
      >
        {status.sources.map((entry) => {
          const isActive = entry.id === status.active;
          const isRemote = entry.from === 'cloudflare-d1';
          const nameId = `source-name-${entry.id}`;
          return (
            <Item
              key={entry.id}
              role="listitem"
              aria-current={isActive}
              aria-labelledby={nameId}
              className="
                relative col-span-full grid min-h-9.5 grid-cols-subgrid gap-2
                rounded-none border-0 px-2.5 py-1.5
                not-first:before:absolute not-first:before:inset-x-0
                not-first:before:top-0 not-first:before:h-px
                not-first:before:bg-border
                hover:bg-muted/50
              "
            >
              {sourceTypes[entry.from].icon}
              <SourceTitle id={nameId} name={entry.name} />
              <SourceDatabase entry={entry} />
              <ItemActions className="justify-end gap-0.5">
                {isRemote && !isActive && (
                  <SourceActionButton
                    action="remove"
                    nameId={nameId}
                    disabled={busy}
                    title={t('sources.removeHint', { name: entry.name })}
                    onConfirm={() => run({ action: 'remove', id: entry.id })}
                  />
                )}
                <SourceActionButton
                  action="test"
                  nameId={nameId}
                  disabled={busy}
                  onClick={() => run({ action: 'test', id: entry.id })}
                />
                <SourceActionButton
                  action="edit"
                  nameId={nameId}
                  disabled={busy}
                  onClick={() => edit(entry)}
                />
                <SourceActionButton
                  action="switch"
                  nameId={nameId}
                  active={isActive}
                  disabled={busy}
                  onClick={() => run({ action: 'switch', id: entry.id })}
                />
              </ItemActions>
            </Item>
          );
        })}
      </ItemGroup>
      <AddSourceRow disabled={busy} onAdd={() => open({ view: 'add' })} />
    </div>
  );
}
