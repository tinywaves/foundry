import {
  ChevronDownIcon,
  DownloadIcon,
  FolderOpenIcon,
  PlusIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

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

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" />}>
        <PlusIcon />
        <span>{t('skills.new')}</span>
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
            onClick={titleKey === 'skills.createManually' ? onCreateManually : undefined}
          >
            <Icon aria-hidden="true" className="mt-0.5 size-4" />
            <div className="flex min-w-0 flex-col gap-0.5 whitespace-normal">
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
