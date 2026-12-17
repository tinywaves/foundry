import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Popover } from '@astryxdesign/core/Popover';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface DeleteProviderProps {
  name: string;
  isDisabled: boolean;
  disabledMessage?: string;
  isDeleting: boolean;
  hasError: boolean;
  onDelete: () => void;
  onReset: () => void;
}

export function DeleteProvider({
  name,
  isDisabled,
  disabledMessage,
  isDeleting,
  hasError,
  onDelete,
  onReset,
}: DeleteProviderProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const title = t('providers.deleteTitle', { name });
  function change(shouldOpen: boolean) {
    if (isDeleting) {
      return;
    }
    setIsOpen(shouldOpen);
    onReset();
  }
  return (
    <Popover
      label={title}
      alignment="end"
      isModal={false}
      isOpen={isOpen}
      onOpenChange={change}
      width={280}
      content={(
        <VStack gap={3}>
          <Text weight="semibold">{title}</Text>
          {hasError && <Text role="alert">{t('providers.deleteError')}</Text>}
          <HStack justify="end" gap={2}>
            <Button label={t('providers.cancel')} isDisabled={isDeleting} onClick={() => change(false)} />
            <Button
              label={t('providers.delete')}
              variant="destructive"
              isDisabled={isDisabled}
              isLoading={isDeleting}
              onClick={onDelete}
            />
          </HStack>
        </VStack>
      )}
    >
      <IconButton
        label={t('providers.deleteLabel', { name })}
        tooltip={disabledMessage}
        variant="ghost"
        icon={<Trash2Icon size={16} />}
        isDisabled={isDisabled}
      />
    </Popover>
  );
}
