import type { SkillDetail, SkillFileNode } from '@dhzh/foundry-shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LoaderCircleIcon, SaveIcon } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBeforeUnload, useBlocker, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { LazyCodeEditor } from '@/components/lazy-code-editor';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

import { getSkill, saveSkillFiles, skillQueryKey, skillsQueryKey } from '../api';
import { addSkillEntry, changeSkillFiles, findSkillFile } from '../file-tree';
import { Empty } from '@/components/empty';
import { CreateSkillDialog } from './create-skill-dialog';
import { SkillFileNavigation } from './skill-file-navigation';

export function SkillWorkspace({ skill }: { skill: SkillDetail }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [selectedPath, setSelectedPath] = useState('SKILL.md');
  const [files, setFiles] = useState<SkillFileNode[]>(skill.files);
  const [savedFiles, setSavedFiles] = useState(skill.files);
  const [isOverviewPending, setIsOverviewPending] = useState(false);
  const selected = findSkillFile(files, selectedPath);
  const content = selected?.content ?? '';
  const isDirty = JSON.stringify(files) !== JSON.stringify(savedFiles);
  const mutation = useMutation({
    mutationFn: () => saveSkillFiles(skill.name, files),
    onSuccess: (saved) => {
      setFiles(saved.files);
      setSavedFiles(saved.files);
      queryClient.setQueryData(skillQueryKey(skill.name), saved);
      void queryClient.invalidateQueries({ queryKey: skillsQueryKey });
      toast.success(t('skills.contentSaved'));
    },
    onError: () => toast.error(t('skills.contentSaveError')),
  });
  const blocker = useBlocker(isDirty || mutation.isPending);
  useBeforeUnload(useCallback((event) => {
    if (isDirty || mutation.isPending) {
      event.preventDefault();
    }
  }, [isDirty, mutation.isPending]));
  const save = () => {
    if (isDirty && !mutation.isPending) {
      mutation.mutate();
    }
  };

  return (
    <>
      <div
        className="
          flex min-h-0 flex-1 flex-col border-t
          md:flex-row
        "
      >
        <SkillFileNavigation
          files={files}
          overviewDisabled={mutation.isPending}
          selectedPath={selectedPath}
          onSelect={setSelectedPath}
          onCreate={(entry, parent) => {
            if (mutation.isPending) {
              return;
            }

            setFiles((current) => addSkillEntry(current, parent, entry));
            if (!entry.children) {
              setSelectedPath(entry.path);
            }
          }}
          onAction={(action) => {
            if (mutation.isPending || action.type !== 'delete') {
              return;
            }

            const path = action.entry.path;
            setFiles((current) => changeSkillFiles(current, path, () => null));
            if (selectedPath === path || selectedPath.startsWith(`${path}/`)) {
              setSelectedPath('SKILL.md');
            }
          }}
          onOverview={() => {
            if (isDirty) {
              setIsOverviewPending(true);
            } else {
              setIsEditing(true);
            }
          }}
        />
        <section className="flex min-h-0 min-w-0 flex-1 flex-col" aria-labelledby="skill-file-title">
          <header
            className="
              flex h-10 shrink-0 items-center justify-between gap-2 border-b
              px-4
            "
          >
            <h1
              id="skill-file-title"
              className="min-w-0 truncate font-mono text-xs font-medium"
              title={selectedPath}
            >
              {selectedPath}
            </h1>
            <div className="flex items-center gap-2">
              <span role="status" className="text-xs text-muted-foreground">
                {t(mutation.isPending ? 'skills.contentSaving' : (isDirty ? 'skills.unsavedChanges' : 'skills.allChangesSaved'))}
              </span>
              <Button disabled={!isDirty || mutation.isPending} onClick={save}>
                {mutation.isPending ? <LoaderCircleIcon className="animate-spin" /> : <SaveIcon />}
                <span>{t('skills.saveContent')}</span>
              </Button>
            </div>
          </header>
          <div className="min-h-0 flex-1 overflow-hidden">
            {selected?.content === null
              ? <Empty title={t('skills.fileNotEditable')} />
              : (
                  <LazyCodeEditor
                    key={selectedPath}
                    height="100%"
                    path={`foundry://skills/${encodeURIComponent(skill.name)}/${selectedPath.split('/').map((segment) => encodeURIComponent(segment)).join('/')}`}
                    value={content}
                    ariaLabel={t('skills.fileEditor', { file: selectedPath })}
                    placeholder={selectedPath === 'SKILL.md' ? t('skills.contentPlaceholder') : ''}
                    readOnly={mutation.isPending}
                    showLineNumbers
                    onChange={(value) => setFiles((current) => changeSkillFiles(current, selectedPath, (file) => ({ path: file.path, content: value })))}
                    onSave={save}
                  />
                )}
          </div>
        </section>
      </div>
      {isEditing && (
        <CreateSkillDialog
          skill={skill}
          onClose={() => setIsEditing(false)}
          onSaved={(saved) => {
            if (saved.name === skill.name) {
              void queryClient.query({
                queryKey: skillQueryKey(skill.name),
                queryFn: ({ signal }) => getSkill(skill.name, signal),
              }).then((updated) => {
                setFiles(updated.files);
                setSavedFiles(updated.files);
              }).catch(() => toast.error(t('skills.loadError')));
            } else {
              void navigate(`/library/skills/${encodeURIComponent(saved.name)}`, { replace: true });
            }
          }}
        />
      )}
      <Dialog
        open={blocker.state === 'blocked' || isOverviewPending}
        onOpenChange={(open) => {
          if (open) {
            return;
          }

          blocker.reset?.();
          setIsOverviewPending(false);
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{t('skills.leaveTitle')}</DialogTitle>
            <DialogDescription>{t('skills.leaveDescription')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                blocker.reset?.();
                setIsOverviewPending(false);
              }}
            >
              {t('skills.keepEditing')}
            </Button>
            <Button
              variant="destructive"
              disabled={mutation.isPending}
              onClick={() => {
                setFiles(savedFiles);
                if (!findSkillFile(savedFiles, selectedPath)) {
                  setSelectedPath('SKILL.md');
                }
                if (isOverviewPending) {
                  setIsEditing(true);
                  setIsOverviewPending(false);
                } else {
                  blocker.proceed?.();
                }
              }}
            >
              {t('skills.discardChanges')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
