import { inAppPosition } from '@foundry/contracts';
import { useTranslation } from 'react-i18next';
import { useSetting } from '#app/data/settings';
import { Toaster } from '#components/ui/sonner';

export function NotificationToaster() {
  const { t } = useTranslation();
  const position = useSetting(inAppPosition);
  return (
    <Toaster
      position={position}
      offset={{ top: 'calc(var(--dialog-block-margin, 12px) + 12px)' }}
      closeButton
      containerAriaLabel={t('settings.notifications.title')}
      toastOptions={{ closeButtonAriaLabel: t('common.close') }}
    />
  );
}
