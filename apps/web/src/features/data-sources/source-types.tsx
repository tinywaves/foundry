import { cloudflareD1Name } from '@foundry/contracts';
import type { DataSource } from '@foundry/contracts';
import Database02Icon from '@hugeicons/core-free-icons/Database02Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import cloudflareIcon from '@lobehub/icons-static-svg/icons/cloudflare-color.svg';
import type { ReactElement } from 'react';

export const sourceTypes = {
  'local-sqlite': {
    name: 'Local SQLite',
    icon: (
      <HugeiconsIcon
        icon={Database02Icon}
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    ),
  },
  'cloudflare-d1': {
    name: cloudflareD1Name,
    icon: <img src={cloudflareIcon} className="size-4 shrink-0" alt="" />,
  },
} satisfies Record<DataSource['from'], { name: string; icon: ReactElement }>;
