import type { Agent, Instruction } from '@dhzh/foundry-shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LoaderCircleIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { agentsQueryKey } from '@/features/agents/state/use-agents';

import { deleteInstruction } from '../api';
import { instructionsQueryKey } from '../state/use-instructions';

export function DeleteInstructionDialog({ instruction, onClose }: { instruction: Instruction; onClose: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => deleteInstruction(instruction.id),
    onSuccess: () => {
      queryClient.setQueryData<Instruction[]>(
        instructionsQueryKey,
        (current) => current?.filter(({ id }) => id !== instruction.id),
      );
      queryClient.setQueryData<Agent[]>(
        agentsQueryKey,
        (current) => current?.map((agent) => {
          const instructionIds = agent.instructionIds.filter((id) => id !== instruction.id);
          return { ...agent, instructionIds, enabled: instructionIds.length > 0 && agent.enabled };
        }),
      );
      void queryClient.invalidateQueries({ queryKey: instructionsQueryKey });
      void queryClient.invalidateQueries({ queryKey: agentsQueryKey });
      toast.success(t('instructions.deleted'));
      onClose();
    },
    onError: () => toast.error(t('instructions.deleteError')),
  });
  const close = () => {
    if (!mutation.isPending) {
      onClose();
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
    >
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{t('instructions.deleteConfirmTitle')}</DialogTitle>
          <DialogDescription>{t('instructions.deleteConfirmDescription', { name: instruction.name })}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="ghost" disabled={mutation.isPending} onClick={close}>{t('common.cancel')}</Button>
          <Button type="button" variant="destructive" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending && <LoaderCircleIcon className="animate-spin" />}
            <span>{t('instructions.delete')}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
