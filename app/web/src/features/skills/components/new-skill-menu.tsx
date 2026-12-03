import {
  ChevronDownIcon,
  DownloadIcon,
  FolderOpenIcon,
  PlusIcon,
  LoaderCircleIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { pickLocalPath, FilePickerApiError } from '@/lib/file-picker';
import { importLocalSkill, SkillApiError, skillsQueryKey } from '../api';

const options = [
  {
    titleKey: 'skills.createManually',
    descriptionKey: 'skills.createManuallyDescription',
    icon: PlusIcon,
  },
  {
    titleKey: 'skills.importLocal',
    descriptionKey: 'skills.importLocalDescription',
    icon: FolderOpenIcon,
  },
  {
    titleKey: 'skills.importUrl',
    descriptionKey: 'skills.importUrlDescription',
    icon: DownloadIcon,
  },
] as const;

export function NewSkillMenu({ onCreateManually }: { onCreateManually: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: (path: string) => importLocalSkill({ path }),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: skillsQueryKey });
      const message = t('skills.importSummary', { imported: result.imported.length, skipped: result.skipped.length });
      if (result.skipped.length > 0) {
        toast.warning(message, {
          description: (
            <ul className="max-h-40 overflow-y-auto">
              {result.skipped.map((item) => (
                <li key={item.source} className="wrap-break-word">
                  {item.source}
                  :
                  {t(item.code === 'SKILL_NAME_CONFLICT' ? 'skills.importSkippedConflict' : 'skills.importSkippedInvalid')}
                </li>
              ))}
            </ul>
          ),
        });
      } else {
        toast.success(message);
      }
      if (result.imported.length === 1 && result.skipped.length === 0) {
        void navigate(`/library/skills/${encodeURIComponent(result.imported[0].name)}`);
      }
    },
    onError: (error) => {
      const code = error instanceof SkillApiError ? error.code : '';
      let message = 'skills.importError';
      switch (code) {
        case 'SKILL_NAME_CONFLICT': {
          message = 'skills.nameConflict';

          break;
        }
        case 'SKILL_IMPORT_TOO_LARGE': {
          message = 'skills.importTooLarge';

          break;
        }
        case 'INVALID_SKILL_IMPORT':
        case 'INVALID_SKILL_INPUT': {
          message = 'skills.importInvalid';

          break;
        }
        case 'SKILL_IMPORT_READ_FAILED': {
          message = 'skills.importReadError';
          break;
        }
      // No default
      }
      toast.error(t(message));
    },
  });

  const picker = useMutation({
    mutationFn: () => pickLocalPath({
      kind: 'file-or-directory',
      title: t('skills.importLocal'),
      extensions: ['skill', 'zip'],
    }),
    onSuccess: (path) => {
      if (path !== null) {
        mutation.mutate(path);
      }
    },
    onError: (error) => {
      let message = 'filePicker.error';
      if (error instanceof FilePickerApiError && error.code === 'FILE_PICKER_UNAVAILABLE') {
        message = 'filePicker.unavailable';
      } else if (error instanceof FilePickerApiError && error.code === 'FILE_PICKER_BUSY') {
        message = 'filePicker.busy';
      }
      toast.error(t(message));
    },
  });
  const isPending = picker.isPending || mutation.isPending;
  let label = 'skills.new';
  if (picker.isPending) {
    label = 'filePicker.selecting';
  } else if (mutation.isPending) {
    label = 'skills.importing';
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" disabled={isPending} />}>
        {isPending ? <LoaderCircleIcon className="animate-spin" /> : <PlusIcon />}
        <span>{t(label)}</span>
        <ChevronDownIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-max max-w-[min(20rem,calc(100vw-2rem))]"
      >
        {options.map(({ titleKey, descriptionKey, icon: Icon }) => (
          <DropdownMenuItem
            key={titleKey}
            className="items-start gap-2 p-2"
            onClick={() => {
              if (titleKey === 'skills.createManually') {
                onCreateManually();
              } else if (titleKey === 'skills.importLocal') {
                picker.mutate();
              }
            }}
          >
            <Icon aria-hidden="true" className="mt-0.5 size-4" />
            <div
              className="flex min-w-0 flex-col gap-0.5 whitespace-normal"
            >
              <span className="text-sm">{t(titleKey)}</span>
              <span className="text-xs text-muted-foreground">
                {t(descriptionKey)}
              </span>
            </div>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
