import type { Skill } from '@dhzh/foundry-shared';
import { EllipsisIcon, PencilIcon, Trash2Icon, UserRoundPlusIcon } from 'lucide-react';
import type { ComponentType, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { SkillAgentToggles } from './skill-agent-toggles';

export function SkillListItem({
  skill,
  isSelected,
  selectionDisabled,
  onSelectedChange,
  onEdit,
  onDelete,
  onAssign,
}: {
  skill: Skill;
  isSelected: boolean;
  selectionDisabled: boolean;
  onSelectedChange: (isSelected: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  onAssign: () => void;
}) {
  const { t } = useTranslation();
  return (
    <ContextMenu>
      <ContextMenuTrigger
        render={(
          <div
            role="listitem"
            data-selected={isSelected || undefined}
            className="
              group flex h-9 items-center rounded-md px-2 transition-colors
              hover:bg-muted/50
              has-aria-expanded:bg-muted/50
              data-selected:bg-muted/50
            "
          />
        )}
      >
        <div className="flex w-8 shrink-0 items-center">
          <Checkbox
            checked={isSelected}
            disabled={selectionDisabled}
            onCheckedChange={onSelectedChange}
            aria-label={t('skills.selectAria', { name: skill.name })}
            className="
              opacity-0
              group-focus-within:opacity-100
              group-hover:opacity-100
              focus-visible:opacity-100
              data-checked:opacity-100
              [@media(hover:none)]:opacity-100
            "
          />
        </div>
        <Link
          to={`/library/skills/${encodeURIComponent(skill.name)}`}
          className="
            flex min-w-0 flex-1 items-center gap-2 rounded-sm text-sm
            focus-visible:outline-2 focus-visible:outline-ring
          "
        >
          <span className="min-w-0 truncate font-medium">{skill.name}</span>
          <span
            className="min-w-0 flex-1 basis-0 truncate text-muted-foreground"
          >
            {skill.description}
          </span>
        </Link>
        {!isSelected && (
          <>
            <div
              className="
                ml-2 hidden shrink-0
                md:block
              "
            >
              <SkillAgentToggles name={skill.name} />
            </div>
            <div
              className="
                flex w-9 shrink-0 justify-end overflow-hidden
                md:w-0
                md:group-focus-within:w-9
                md:group-hover:w-9
                md:group-has-aria-expanded:w-9
                [@media(hover:none)]:w-9
              "
            >
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={(
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t('skills.actionsAria', { name: skill.name })}
                      className="shrink-0 text-muted-foreground"
                    />
                  )}
                >
                  <EllipsisIcon />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <SkillMenuItems Item={DropdownMenuItem} onEdit={onEdit} onDelete={onDelete} onAssign={onAssign} />
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </>
        )}
      </ContextMenuTrigger>
      {!isSelected && (
        <ContextMenuContent>
          <SkillMenuItems Item={ContextMenuItem} onEdit={onEdit} onDelete={onDelete} onAssign={onAssign} />
        </ContextMenuContent>
      )}
    </ContextMenu>
  );
}

function SkillMenuItems({ Item, onEdit, onDelete, onAssign }: {
  Item: ComponentType<{ variant?: 'default' | 'destructive'; onClick?: () => void; children?: ReactNode }>;
  onEdit: () => void;
  onDelete: () => void;
  onAssign: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <Item onClick={onAssign}>
        <UserRoundPlusIcon />
        <span>{t('skills.assign')}</span>
      </Item>
      <Item onClick={onEdit}>
        <PencilIcon />
        <span>{t('skills.edit')}</span>
      </Item>
      <Item variant="destructive" onClick={onDelete}>
        <Trash2Icon />
        <span>{t('skills.delete')}</span>
      </Item>
    </>
  );
}
