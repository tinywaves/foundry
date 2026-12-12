import type {
  AgentSkillDetail,
  SkillDetail,
  SkillFileNode,
} from '@dhzh/foundry-shared';
import { getAgentSkillBringInBlockReason } from '@dhzh/foundry-shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  LoaderCircleIcon,
  PackagePlusIcon,
  SaveIcon,
  Trash2Icon,
} from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBeforeUnload, useBlocker, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { Empty } from '@/components/empty';
import { LazyCodeEditor } from '@/components/lazy-code-editor';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  agentSkillsQueryKey,
  bringInAgentSkill,
  deleteInstalledAgentSkill,
} from '@/features/agents/api';

import {
  getSkill,
  saveSkillFiles,
  skillAssignmentsQueryKey,
  skillQueryKey,
  skillsQueryKey,
} from '../api';
import { bringInErrorKey } from '../bring-in-error-key';
import { addSkillEntry, changeSkillFiles, findSkillFile } from '../file-tree';
import { CreateSkillDialog } from './create-skill-dialog';
import { DeleteInstalledSkillDialog } from './delete-installed-skill-dialog';
import { DeleteSkillDialog } from './delete-skill-dialog';
import { SkillAgentToggles } from './skill-agent-toggles';
import { SkillFileNavigation } from './skill-file-navigation';

type SkillWorkspaceProps
  = | { mode?: 'library'; skill: SkillDetail }
    | { mode: 'agent'; skill: AgentSkillDetail; agentId: string };

export function SkillWorkspace(props: SkillWorkspaceProps) {
  const { skill } = props;
  const isReadOnly = props.mode === 'agent';
  const agentId = props.mode === 'agent' ? props.agentId : undefined;
  const agentSkill = props.mode === 'agent' ? props.skill : undefined;
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeletingInstalled, setIsDeletingInstalled] = useState(false);
  const [selectedPath, setSelectedPath] = useState('SKILL.md');
  const [files, setFiles] = useState<SkillFileNode[]>(skill.files);
  const [savedFiles, setSavedFiles] = useState(skill.files);
  const [isOverviewPending, setIsOverviewPending] = useState(false);
  const selected = findSkillFile(files, selectedPath);
  const content = selected?.content ?? '';
  const isDirty = !isReadOnly && JSON.stringify(files) !== JSON.stringify(savedFiles);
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
  const bringIn = useMutation({
    mutationFn: async () => {
      if (!agentId || !agentSkill) {
        throw new Error('Missing agent skill');
      }
      return bringInAgentSkill(agentId, agentSkill.directoryName);
    },
    onSuccess: (saved) => {
      toast.success(t('skills.bringInSuccess', { name: saved.name }));
      if (agentId) {
        void queryClient.invalidateQueries({ queryKey: agentSkillsQueryKey(agentId) });
      }
      void queryClient.invalidateQueries({ queryKey: skillAssignmentsQueryKey });
      void queryClient.invalidateQueries({ queryKey: skillsQueryKey });
      void navigate(`/library/skills/${encodeURIComponent(saved.name)}`);
    },
    onError: (error) => toast.error(t(bringInErrorKey(error))),
  });
  const installedRemoval = useMutation({
    mutationFn: async () => {
      if (!agentId || !agentSkill) {
        throw new Error('Missing agent skill');
      }
      return deleteInstalledAgentSkill(agentId, agentSkill.directoryName);
    },
    onSuccess: () => {
      toast.success(t('skills.deleteInstalledSuccess', { name: agentSkill?.name ?? skill.name }));
      if (agentId) {
        void queryClient.invalidateQueries({ queryKey: agentSkillsQueryKey(agentId) });
      }
      void queryClient.invalidateQueries({ queryKey: skillAssignmentsQueryKey });
      void queryClient.invalidateQueries({ queryKey: skillsQueryKey });
      setIsDeletingInstalled(false);
      if (agentId) {
        void navigate(`/agents/${encodeURIComponent(agentId)}/skills`);
      }
    },
    onError: () => toast.error(t('skills.deleteInstalledError')),
  });
  const blocker = useBlocker(!isDeleting && (isDirty || mutation.isPending));
  useBeforeUnload(useCallback((event) => {
    if ((isDirty && !isDeleting) || mutation.isPending) {
      event.preventDefault();
    }
  }, [isDeleting, isDirty, mutation.isPending]));
  const save = () => {
    if (!isReadOnly && isDirty && !mutation.isPending) {
      mutation.mutate();
    }
  };
  const bringInBlockReason = agentSkill
    ? getAgentSkillBringInBlockReason(agentSkill)
    : undefined;
  const isBringInBlocked = bringInBlockReason !== undefined;
  const bringInBlockedLabel = bringInBlockReason === 'invalid-name'
    ? t('skills.bringInInvalidName')
    : t('skills.bringInNameMismatch');
  const editorPath = isReadOnly && agentId && agentSkill
    ? `foundry://agents/${encodeURIComponent(agentId)}/skills/${encodeURIComponent(agentSkill.directoryName)}`
    : `foundry://skills/${encodeURIComponent(skill.name)}`;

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
          readOnly={isReadOnly}
          selectedPath={selectedPath}
          onSelect={setSelectedPath}
          onCreate={(entry, parent) => {
            if (isReadOnly || mutation.isPending) {
              return;
            }

            setFiles((current) => addSkillEntry(current, parent, entry));
            if (!entry.children) {
              setSelectedPath(entry.path);
            }
          }}
          onAction={(action) => {
            if (isReadOnly || mutation.isPending || action.type !== 'delete') {
              return;
            }

            const path = action.entry.path;
            setFiles((current) => changeSkillFiles(current, path, () => null));
            if (selectedPath === path || selectedPath.startsWith(`${path}/`)) {
              setSelectedPath('SKILL.md');
            }
          }}
          onOverview={() => {
            if (isReadOnly) {
              return;
            }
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
              {isReadOnly
                ? (
                    <>
                      {agentSkill && !agentSkill.isManaged && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          title={isBringInBlocked ? bringInBlockedLabel : t('skills.bringIn')}
                          aria-label={isBringInBlocked ? bringInBlockedLabel : t('skills.bringIn')}
                          disabled={isBringInBlocked || bringIn.isPending}
                          onClick={() => bringIn.mutate()}
                        >
                          {bringIn.isPending
                            ? <LoaderCircleIcon className="animate-spin" />
                            : <PackagePlusIcon />}
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="
                          text-destructive
                          hover:text-destructive
                        "
                        title={t('skills.deleteInstalled')}
                        aria-label={t('skills.deleteInstalled')}
                        disabled={installedRemoval.isPending}
                        onClick={() => setIsDeletingInstalled(true)}
                      >
                        <Trash2Icon />
                      </Button>
                    </>
                  )
                : (
                    <>
                      <span
                        role="status"
                        className="text-xs text-muted-foreground"
                      >
                        {t(mutation.isPending ? 'skills.contentSaving' : (isDirty ? 'skills.unsavedChanges' : 'skills.allChangesSaved'))}
                      </span>
                      <Button
                        type="button"
                        size="icon"
                        title={t('skills.saveContent')}
                        aria-label={t('skills.saveContent')}
                        disabled={!isDirty || mutation.isPending}
                        onClick={save}
                      >
                        {mutation.isPending
                          ? (
                              <LoaderCircleIcon
                                className="animate-spin"
                              />
                            )
                          : <SaveIcon />}
                      </Button>
                      <SkillAgentToggles name={skill.name} />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="
                          text-destructive
                          hover:text-destructive
                        "
                        title={t('skills.delete')}
                        aria-label={t('skills.delete')}
                        onClick={() => setIsDeleting(true)}
                      >
                        <Trash2Icon />
                      </Button>
                    </>
                  )}
            </div>
          </header>
          <div className="min-h-0 flex-1 overflow-hidden">
            {selected?.content === null
              ? <Empty title={t('skills.fileNotEditable')} />
              : (
                  <LazyCodeEditor
                    key={selectedPath}
                    height="100%"
                    path={`${editorPath}/${selectedPath.split('/').map((segment) => encodeURIComponent(segment)).join('/')}`}
                    value={content}
                    ariaLabel={t('skills.fileEditor', { file: selectedPath })}
                    placeholder={selectedPath === 'SKILL.md' ? t('skills.contentPlaceholder') : ''}
                    readOnly={isReadOnly || mutation.isPending}
                    showLineNumbers
                    onChange={(value) => {
                      if (isReadOnly) {
                        return;
                      }
                      setFiles((current) => changeSkillFiles(current, selectedPath, (file) => ({ path: file.path, content: value })));
                    }}
                    onSave={isReadOnly ? undefined : save}
                  />
                )}
          </div>
        </section>
      </div>
      {!isReadOnly && isEditing && (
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
      {!isReadOnly && isDeleting && (
        <DeleteSkillDialog
          skill={skill}
          onClose={() => setIsDeleting(false)}
          onDeleted={() => {
            void navigate('/library/skills');
          }}
        />
      )}
      {agentSkill && isDeletingInstalled && (
        <DeleteInstalledSkillDialog
          skill={agentSkill}
          isPending={installedRemoval.isPending}
          onClose={() => setIsDeletingInstalled(false)}
          onConfirm={() => installedRemoval.mutate()}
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
