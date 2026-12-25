import Settings01Icon from '@hugeicons/core-free-icons/Settings01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';

export function SettingsButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-lg"
      aria-label={t('settings.title')}
      onClick={onClick}
    >
      <HugeiconsIcon icon={Settings01Icon} aria-hidden="true" strokeWidth={2} />
    </Button>
  );
}
