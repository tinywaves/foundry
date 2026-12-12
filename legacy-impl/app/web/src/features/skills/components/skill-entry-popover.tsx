import type { SkillFileNode } from '@dhzh/foundry-shared';
import { useId } from 'react';
import type { RefObject } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Popover, PopoverContent } from '@/components/ui/popover';

export function SkillEntryPopover({ entry, anchor, isOpen, onOpenChange, onConfirm }: {
  entry: SkillFileNode;
  anchor: RefObject<HTMLDivElement | null>;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const descriptionId = useId();
  return (
    <Popover open={isOpen} onOpenChange={onOpenChange}>
      <PopoverContent
        anchor={anchor}
        align="start"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        finalFocus={() => anchor.current?.querySelector('button') ?? false}
        className="max-w-[calc(100vw-1.5rem)]"
      >
        <div className="flex flex-col gap-3">
          <h2 id={titleId} className="text-sm font-medium">{t('skills.delete')}</h2>
          <p
            id={descriptionId}
            className="text-xs wrap-anywhere text-muted-foreground"
          >
            <Trans
              i18nKey="skills.deleteEntryDescription"
              values={{ path: entry.path }}
              components={{
                entryPath: (
                  <code
                    className="
                      rounded-sm bg-muted px-1 py-0.5 font-mono wrap-anywhere
                    "
                  />
                ),
              }}
            />
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>{t('common.cancel')}</Button>
            <Button variant="destructive" onClick={onConfirm}>{t('skills.delete')}</Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
