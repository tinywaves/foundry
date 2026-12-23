import Copy01Icon from '@hugeicons/core-free-icons/Copy01Icon';
import FolderOpenIcon from '@hugeicons/core-free-icons/FolderOpenIcon';
import Tick02Icon from '@hugeicons/core-free-icons/Tick02Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '#components/ui/tooltip';
import { useNotifications } from '../../../../../features/notifications/use-notifications';

export function ServerValue({ value, copyLabel, onOpen }: {
  value: string;
  copyLabel: string;
  onOpen?: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const notifications = useNotifications();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) {
      return;
    }

    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      // eslint-disable-next-line n/no-unsupported-features/node-builtins -- The renderer uses the browser Clipboard API.
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      notifications.inApp({ type: 'error', body: t('shell.connection.copyError') });
    }
  }
  const openLabel = t('shell.connection.openDirectory');
  return (
    <div className="flex items-center gap-1 pl-1">
      <code
        className="
          line-clamp-2 min-w-0 flex-1 font-(family-name:--monospace-font)
          wrap-anywhere select-text
        "
      >
        {value}
      </code>
      {onOpen && (
        <Tooltip>
          <TooltipTrigger render={<Button variant="ghost" size="icon-sm" aria-label={openLabel} onClick={onOpen} />}>
            <HugeiconsIcon icon={FolderOpenIcon} aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent>{openLabel}</TooltipContent>
        </Tooltip>
      )}
      <Tooltip>
        <TooltipTrigger render={<Button variant="ghost" size="icon-sm" aria-label={copyLabel} onClick={copy} />}>
          <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent>{copied ? t('shell.connection.copied') : copyLabel}</TooltipContent>
      </Tooltip>
      <span role="status" className="sr-only">{copied && t('shell.connection.copied')}</span>
    </div>
  );
}
