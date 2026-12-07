import type { SkillFileNode } from '@dhzh/foundry-shared';
import { EllipsisIcon, FilePlusIcon, FolderPlusIcon, Trash2Icon } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, buttonVariants } from '@/components/ui/button';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { SkillEntryPopover } from './skill-entry-popover';

export type SkillFileAction = {
  type: 'create';
  parent: string;
  kind: 'file' | 'directory';
} | {
  type: 'delete';
  entry: SkillFileNode;
};

export function SkillFileMenuItems({ entry, Item, onAction }: {
  entry?: SkillFileNode;
  Item: ComponentType<{
    onClick?: () => void;
    variant?: 'default' | 'destructive';
    children?: ReactNode;
  }>;
  onAction: (action: SkillFileAction) => void;
}) {
  const { t } = useTranslation();
  const parent = entry?.path ?? '';
  return (
    <>
      {(!entry || entry.children) && (
        <>
          <Item onClick={() => onAction({ type: 'create', parent, kind: 'file' })}>
            <FilePlusIcon />
            {t('skills.newFile')}
          </Item>
          <Item onClick={() => onAction({ type: 'create', parent, kind: 'directory' })}>
            <FolderPlusIcon />
            {t('skills.newFolder')}
          </Item>
        </>
      )}
      {entry && entry.path !== 'SKILL.md' && (
        <Item variant="destructive" onClick={() => onAction({ type: 'delete', entry })}>
          <Trash2Icon />
          {t('skills.delete')}
        </Item>
      )}
    </>
  );
}

export function SkillFileActions({
  entry,
  onAction,
  children,
  isActive = false,
  readOnly = false,
}: {
  entry?: SkillFileNode;
  onAction: (action: SkillFileAction) => void;
  children: ReactNode;
  isActive?: boolean;
  readOnly?: boolean;
}) {
  const { t } = useTranslation();
  const rowRef = useRef<HTMLDivElement>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const handleAction = (action: SkillFileAction) => {
    if (action.type === 'delete') {
      setIsDeleting(true);
    } else {
      onAction(action);
    }
  };
  const rowClassName = cn(buttonVariants({ variant: 'ghost' }), `
    group/file relative flex w-full min-w-0 justify-start p-0
    data-active:bg-muted data-active:text-foreground
  `);
  if (readOnly || entry?.path === 'SKILL.md') {
    return (
      <div className={rowClassName} data-active={isActive || undefined}>
        {children}
      </div>
    );
  }
  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger
          render={(
            <div ref={rowRef} className={rowClassName} data-active={isActive || undefined} />
          )}
        >
          {children}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={(
                <Button
                  variant="link"
                  size="icon"
                  aria-label={t('skills.fileActions', { path: entry?.path ?? t('skills.files') })}
                  className="
                    absolute right-0 shrink-0 text-inherit
                    data-popup-open:opacity-100
                    md:opacity-0
                    md:group-focus-within/file:opacity-100
                    md:group-hover/file:opacity-100
                    [@media(hover:none)]:opacity-100
                  "
                />
              )}
            >
              <EllipsisIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <SkillFileMenuItems Item={DropdownMenuItem} entry={entry} onAction={handleAction} />
            </DropdownMenuContent>
          </DropdownMenu>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <SkillFileMenuItems Item={ContextMenuItem} entry={entry} onAction={handleAction} />
        </ContextMenuContent>
      </ContextMenu>
      {entry && (
        <SkillEntryPopover
          entry={entry}
          anchor={rowRef}
          isOpen={isDeleting}
          onOpenChange={setIsDeleting}
          onConfirm={() => {
            setIsDeleting(false);
            onAction({ type: 'delete', entry });
          }}
        />
      )}
    </>
  );
}
