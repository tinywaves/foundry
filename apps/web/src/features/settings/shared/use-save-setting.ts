import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { saveSetting } from '../../../app/settings';
import { useNotifications } from '../../notifications/use-notifications';

export function useSaveSetting(scope?: { id: string }) {
  const notifications = useNotifications();
  const { t } = useTranslation();
  return useMutation({
    scope,
    mutationFn: saveSetting,
    onError: () => notifications.inApp({ type: 'error', body: t('settings.saveError') }),
  });
}
