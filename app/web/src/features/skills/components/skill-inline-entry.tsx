import { isSkillEntryPath } from '@dhzh/foundry-shared';
import type { SkillFileNode } from '@dhzh/foundry-shared';
import { FileTextIcon, FolderIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Input } from '@/components/ui/input';
import { findSkillFile } from '../file-tree';

export function SkillInlineEntry({ files, parent, kind, onCreate, onCancel }: {
  files: SkillFileNode[];
  parent: string;
  kind: 'file' | 'directory';
  onCreate: (entry: SkillFileNode) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const isFinishedRef = useRef(false);
  const errorId = useId();
  const trimmed = name.trim();
  const path = parent ? `${parent}/${trimmed}` : trimmed;
  const isValid = isSkillEntryPath(trimmed) && !trimmed.includes('/');
  const hasConflict = trimmed !== '' && findSkillFile(files, path) !== undefined;
  const error = hasConflict ? t('skills.fileConflict') : (isSubmitted && !isValid ? t('skills.invalidEntryName') : null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  const create = () => {
    if (isFinishedRef.current) {
      return;
    }
    setIsSubmitted(true);
    if (!isValid || hasConflict) {
      return;
    }

    isFinishedRef.current = true;
    onCreate(kind === 'directory' ? { path, children: [] } : { path, content: '' });
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        create();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        isFinishedRef.current = true;
        onCancel();
      }}
    >
      <div
        className="
          flex h-7 min-w-0 items-center gap-1.5 border-x border-transparent pl-2
        "
      >
        <span className="size-3 shrink-0" />
        {kind === 'directory'
          ? <FolderIcon className="size-3.5 shrink-0" />
          : (
              <FileTextIcon
                className="size-3.5 shrink-0"
              />
            )}
        <Input
          ref={inputRef}
          required
          aria-label={t(kind === 'directory' ? 'skills.newFolder' : 'skills.newFile')}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          maxLength={255}
          value={name}
          className="min-w-0 flex-1"
          onKeyDown={(event) => {
            if (event.key === 'Enter' && event.nativeEvent.isComposing) {
              event.preventDefault();
            }
          }}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => {
            if (trimmed === '' && !isFinishedRef.current) {
              isFinishedRef.current = true;
              onCancel();
            } else {
              create();
            }
          }}
        />
      </div>
      {error && (
        <p
          id={errorId}
          role="alert"
          className="mt-1 px-2 text-xs text-destructive"
        >
          {error}
        </p>
      )}
    </form>
  );
}
