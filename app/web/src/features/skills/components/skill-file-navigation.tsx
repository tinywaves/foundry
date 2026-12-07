import type { SkillFileNode } from '@dhzh/foundry-shared';
import {
  ChevronRightIcon,
  FileTextIcon,
  FolderIcon,
  FilesIcon,
  PlusIcon,
  SlidersHorizontalIcon,
} from 'lucide-react';
import { createContext, use, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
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
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { SkillInlineEntry } from './skill-inline-entry';
import { SkillFileActions, SkillFileMenuItems } from './skill-file-actions';
import type { SkillFileAction } from './skill-file-actions';

type Creation = Extract<SkillFileAction, { type: 'create' }>;
const InlineEntryContext = createContext<{
  creation: Creation | null;
  render: () => React.ReactNode;
}>({
  creation: null,
  render: () => null,
});
InlineEntryContext.displayName = 'InlineEntryContext';

export function SkillFileNavigation({
  files: entries,
  selectedPath,
  onSelect,
  onOverview,
  onAction,
  onCreate,
  overviewDisabled = false,
  readOnly = false,
}: {
  files: SkillFileNode[];
  selectedPath: string;
  onSelect: (path: string) => void;
  onOverview: () => void;
  onAction: (action: SkillFileAction) => void;
  onCreate: (entry: SkillFileNode, parent: string) => void;
  overviewDisabled?: boolean;
  readOnly?: boolean;
}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [creation, setCreation] = useState<Creation | null>(null);
  const isMobile = useIsMobile();
  const handleAction = (action: SkillFileAction) => {
    if (overviewDisabled) {
      return;
    }
    if (action.type === 'create') {
      setCreation(action);
    } else {
      setCreation(null);
      onAction(action);
    }
  };
  const overview = (
    <Button
      variant="ghost"
      className="
        shrink-0 justify-start
        md:gap-1.5 md:pl-6.5
      "
      aria-haspopup="dialog"
      disabled={overviewDisabled || readOnly}
      onClick={() => {
        setIsOpen(false);
        onOverview();
      }}
    >
      <SlidersHorizontalIcon />
      <span>{t('skills.overview')}</span>
    </Button>
  );
  const renderInlineEntry = () => creation && (
    <SkillInlineEntry
      key={`${creation.parent}/${creation.kind}`}
      files={entries}
      parent={creation.parent}
      kind={creation.kind}
      onCancel={() => setCreation(null)}
      onCreate={(entry) => {
        onCreate(entry, creation.parent);
        setCreation(null);
        if (!entry.children) {
          setIsOpen(false);
        }
      }}
    />
  );
  const files = (
    <>
      <InlineEntryContext value={{ creation, render: renderInlineEntry }}>
        <FileEntries
          parent=""
          entries={entries}
          selectedPath={selectedPath}
          readOnly={readOnly}
          onSelect={(path) => {
            setIsOpen(false);
            onSelect(path);
          }}
          onAction={handleAction}
        />
      </InlineEntryContext>
      {!readOnly && (
        <ContextMenu>
          <ContextMenuTrigger render={<div className="min-h-16 flex-1" />} />
          <ContextMenuContent>
            <SkillFileMenuItems Item={ContextMenuItem} onAction={handleAction} />
          </ContextMenuContent>
        </ContextMenu>
      )}
    </>
  );
  return (
    <>
      <nav
        aria-label={t('skills.fileNavigation')}
        className="
          hidden w-56 shrink-0 flex-col gap-2 overflow-y-auto border-r p-3
          md:flex
        "
      >
        {overview}
        {!isMobile && files}
      </nav>
      <div
        className="
          flex shrink-0 items-center gap-2 border-b p-2
          md:hidden
        "
      >
        {overview}
        <Sheet
          open={isOpen}
          onOpenChange={(open) => {
            setIsOpen(open);
            if (!open) {
              setCreation(null);
            }
          }}
        >
          <SheetTrigger render={<Button variant="outline" />}>
            <FilesIcon />
            <span>{t('skills.files')}</span>
          </SheetTrigger>
          <SheetContent side="left" aria-describedby={undefined}>
            <SheetTitle className="sr-only">{t('skills.fileNavigation')}</SheetTitle>
            <nav
              aria-label={t('skills.fileNavigation')}
              className="
                flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 pt-14
                pb-3
              "
            >
              {!readOnly && (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={(
                      <Button
                        variant="outline"
                        className="w-full shrink-0 justify-start"
                      />
                    )}
                  >
                    <PlusIcon />
                    <span>{t('skills.newEntry')}</span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <SkillFileMenuItems Item={DropdownMenuItem} onAction={handleAction} />
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              {files}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}

function FileEntries({ entries, parent, selectedPath, onSelect, onAction, readOnly }: {
  entries: SkillFileNode[];
  parent: string;
  selectedPath: string;
  onSelect: (path: string) => void;
  onAction: (action: SkillFileAction) => void;
  readOnly: boolean;
}) {
  const inline = use(InlineEntryContext);
  const children = entries.toSorted((a, b) => Boolean(a.children) === Boolean(b.children) ? a.path.localeCompare(b.path) : (a.children ? -1 : 1));
  return (
    <ul className="min-w-0 shrink-0">
      {inline.creation?.parent === parent && <li>{inline.render()}</li>}
      {children.map((entry) => (
        <FileEntry
          key={entry.path}
          entry={entry}
          selectedPath={selectedPath}
          onSelect={onSelect}
          onAction={onAction}
          readOnly={readOnly}
        />
      ))}
    </ul>
  );
}

function FileEntry({ entry, selectedPath, onSelect, onAction, readOnly }: {
  entry: SkillFileNode;
  selectedPath: string;
  onSelect: (path: string) => void;
  onAction: (action: SkillFileAction) => void;
  readOnly: boolean;
}) {
  const [isExpanded, setIsExpanded] = useState(true);
  const isDirectory = entry.children !== undefined;
  return (
    <li className="min-w-0">
      <SkillFileActions
        entry={entry}
        isActive={selectedPath === entry.path}
        readOnly={readOnly}
        onAction={(action) => {
          if (action.type === 'create') {
            setIsExpanded(true);
          }
          onAction(action);
        }}
      >
        <button
          type="button"
          aria-current={!isDirectory && selectedPath === entry.path ? 'page' : undefined}
          aria-expanded={isDirectory ? isExpanded : undefined}
          className="
            flex h-7 w-full min-w-0 flex-1 items-center gap-1.5 rounded-md pr-9
            pl-2 text-left text-xs font-normal outline-none
            focus-visible:ring-2 focus-visible:ring-ring
          "
          onClick={() => {
            if (isDirectory) {
              setIsExpanded(!isExpanded);
            } else {
              onSelect(entry.path);
            }
          }}
        >
          <span className="flex size-3 shrink-0 items-center justify-center">
            {isDirectory && (
              <ChevronRightIcon
                className={cn('size-3 transition-transform', isExpanded && `
                  rotate-90
                `)}
              />
            )}
          </span>
          {isDirectory
            ? <FolderIcon className="size-3.5 shrink-0" />
            : (
                <FileTextIcon
                  className="size-3.5 shrink-0"
                />
              )}
          <span className="truncate" title={entry.path}>{entry.path.split('/').at(-1)}</span>
        </button>
      </SkillFileActions>
      {isDirectory && isExpanded && (
        <div className="ml-3 border-l pl-1">
          <FileEntries
            parent={entry.path}
            entries={entry.children}
            selectedPath={selectedPath}
            onSelect={onSelect}
            onAction={onAction}
            readOnly={readOnly}
          />
        </div>
      )}
    </li>
  );
}
