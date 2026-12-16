import { Button } from '@astryxdesign/core/Button';
import { useClipboard } from '@astryxdesign/core/hooks';
import { HStack, StackItem } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { CheckIcon, CopyIcon, FolderOpenIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNotifications } from '../../../../../features/notifications/use-notifications';
import { styles } from './index.stylex';

export function ServerValue({ value, copyLabel, onOpen }: {
  value: string;
  copyLabel: string;
  onOpen?: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const notifications = useNotifications();
  const copied = t('shell.connection.copied');
  const { copy, isCopied } = useClipboard({ announce: copied });
  const openLabel = t('shell.connection.openDirectory');
  return (
    <HStack align="center" gap={0} paddingInlineStart={1.5}>
      <StackItem size="fill">
        <Text type="code" size="sm" color={onOpen ? 'secondary' : 'primary'} maxLines={2} xstyle={styles.value}>
          {value}
        </Text>
      </StackItem>
      {onOpen && (
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          label={openLabel}
          tooltip={openLabel}
          icon={<FolderOpenIcon size={14} />}
          clickAction={onOpen}
          xstyle={styles.iconButton}
        />
      )}
      <Button
        isIconOnly
        size="sm"
        variant="ghost"
        label={copyLabel}
        tooltip={isCopied ? copied : copyLabel}
        icon={isCopied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
        clickAction={async () => {
          if (!await copy(value)) {
            notifications.inApp({ type: 'error', body: t('shell.connection.copyError') });
          }
        }}
        xstyle={styles.iconButton}
      />
    </HStack>
  );
}
