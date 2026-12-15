import { useMutation } from '@tanstack/react-query';
import { useToast } from '@astryxdesign/core/Toast';
import { useTranslation } from 'react-i18next';
import { saveSetting } from '../../../app/settings';

export function useSaveSetting(scope?: { id: string }) {
  const toast = useToast();
  const { t } = useTranslation();
  return useMutation({
    scope,
    mutationFn: saveSetting,
    onError: () => toast({ type: 'error', body: t('settings.saveError') }),
  });
}
