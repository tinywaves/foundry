import { useDraggable } from '@dnd-kit/core';
import type { Instruction } from '@dhzh/foundry-shared';
import {
  EllipsisIcon,
  FileTextIcon,
  GripVerticalIcon,
  PencilIcon,
  RotateCwIcon,
  Trash2Icon,
} from 'lucide-react';
import type {
  ComponentType,
  ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';

import { Empty } from '@/components/empty';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import { Skeleton } from '@/components/ui/skeleton';
import { libraryInstructionDragId } from '@/features/agents/drag';
import { cn } from '@/lib/utils';

interface InstructionLibraryProps {
  instructions: Instruction[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onEdit: (instruction: Instruction) => void;
  onDelete: (instruction: Instruction) => void;
  onPreload: () => void;
}

export function InstructionLibrary({
  instructions,
  isLoading,
  isError,
  onRetry,
  onEdit,
  onDelete,
  onPreload,
}: InstructionLibraryProps) {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <Card className="gap-0 py-0">
        <div className="divide-y">
          {[0, 1, 2].map((index) => (
            <div key={index} className="flex items-center gap-2 p-3">
              <Skeleton className="size-3.5 rounded-sm" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card className="items-start gap-3 p-4">
        <p className="text-xs text-muted-foreground">
          {t('instructions.loadError')}
        </p>
        <Button type="button" variant="outline" onClick={onRetry}>
          <RotateCwIcon />
          <span>{t('common.retry')}</span>
        </Button>
      </Card>
    );
  }

  if (instructions.length === 0) {
    return (
      <Card className="gap-0 py-0">
        <Empty
          icon={FileTextIcon}
          title={t('instructions.emptyTitle')}
          description={t('instructions.emptyDescription')}
        />
      </Card>
    );
  }

  return (
    <Card className="gap-0 py-0">
      <ul aria-label={t('instructions.listAria')} className="divide-y">
        {instructions.map((instruction) => (
          <InstructionLibraryItem
            key={instruction.id}
            instruction={instruction}
            onRequestDelete={() => onDelete(instruction)}
            onEdit={() => {
              onEdit(instruction);
            }}
            onPreload={onPreload}
          />
        ))}
      </ul>
    </Card>
  );
}

interface InstructionLibraryItemProps {
  instruction: Instruction;
  onEdit: () => void;
  onPreload: () => void;
  onRequestDelete: () => void;
}

function InstructionLibraryItem({
  instruction,
  onEdit,
  onPreload,
  onRequestDelete,
}: InstructionLibraryItemProps) {
  const { t } = useTranslation();
  const {
    attributes,
    isDragging,
    listeners,
    setNodeRef,
  } = useDraggable({
    id: libraryInstructionDragId(instruction.id),
    data: {
      type: 'library-instruction',
      instructionId: instruction.id,
    },
  });

  return (
    <ContextMenu>
      <ContextMenuTrigger
        ref={setNodeRef}
        render={(
          <li
            {...listeners}
            data-instruction-id={instruction.id}
            className={cn(
              `
                group flex cursor-grab items-center gap-2 py-2.5 pr-1 pl-3
                hover:bg-muted/40
                active:cursor-grabbing
              `,
              isDragging && 'opacity-40',
            )}
          />
        )}
      >
        <GripVerticalIcon
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
        <button
          {...attributes}
          type="button"
          className="
            flex min-w-0 flex-1 cursor-grab items-center gap-2 text-left text-xs
            outline-none
            focus-visible:underline focus-visible:underline-offset-3
            active:cursor-grabbing
          "
          onClick={onEdit}
          onFocus={onPreload}
          onPointerEnter={onPreload}
        >
          <span className="min-w-0 flex-1 truncate">
            {instruction.name}
          </span>
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={(
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t('instructions.actionsAria', {
                  name: instruction.name,
                })}
                className="
                  -my-1.5 shrink-0 text-muted-foreground opacity-0
                  transition-opacity
                  group-hover:opacity-100
                  focus-visible:opacity-100
                  data-popup-open:opacity-100
                  [@media(hover:none)]:opacity-100
                "
                onKeyDown={(event) => {
                  event.stopPropagation();
                }}
                onMouseDown={(event) => {
                  event.stopPropagation();
                }}
                onPointerDown={(event) => {
                  event.stopPropagation();
                }}
                onTouchStart={(event) => {
                  event.stopPropagation();
                }}
              />
            )}
          >
            <EllipsisIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <InstructionMenuItems
              Item={DropdownMenuItem}
              onDelete={onRequestDelete}
              onEdit={onEdit}
            />
          </DropdownMenuContent>
        </DropdownMenu>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <InstructionMenuItems
          Item={ContextMenuItem}
          onDelete={onRequestDelete}
          onEdit={onEdit}
        />
      </ContextMenuContent>
    </ContextMenu>
  );
}

type InstructionMenuItem = ComponentType<{
  variant?: 'default' | 'destructive';
  disabled?: boolean;
  onClick?: () => void;
  children?: ReactNode;
}>;

interface InstructionMenuItemsProps {
  Item: InstructionMenuItem;
  onEdit: () => void;
  onDelete: () => void;
}

function InstructionMenuItems({
  Item,
  onEdit,
  onDelete,
}: InstructionMenuItemsProps) {
  const { t } = useTranslation();

  return (
    <>
      <Item onClick={onEdit}>
        <PencilIcon />
        <span>{t('instructions.edit')}</span>
      </Item>
      <Item variant="destructive" onClick={onDelete}>
        <Trash2Icon />
        <span>{t('instructions.delete')}</span>
      </Item>
    </>
  );
}
