import { useMutation } from '@tanstack/react-query';
import { useToast } from '@astryxdesign/core/Toast';
import { saveSetting } from '../../../app/settings';

export function useSaveSetting(scope?: { id: string }) {
  const toast = useToast();
  return useMutation({
    scope,
    mutationFn: saveSetting,
    onError: () => toast({ type: 'error', body: 'Could not save the setting. Please try again.' }),
  });
}
