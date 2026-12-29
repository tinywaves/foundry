import type { SourceAction } from '@foundry/contracts';
import type { ReactNode, Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { DialogFooter } from '#components/ui/dialog';
import { Field } from '#components/ui/field';
import { Input } from '#components/ui/input';

export type SourceFormProps = {
  nameRef?: Ref<HTMLInputElement>;
  busy: boolean;
  cancel: () => void;
  run: (input: SourceAction) => void;
};

export function SourceForm({ name, nameRef, onNameChange, busy, cancel, run, editing, submit, test, children }: SourceFormProps & {
  name: string;
  onNameChange: (name: string) => void;
  editing: boolean;
  submit?: Extract<SourceAction, { action: 'add' | 'edit' }>;
  test?: Extract<SourceAction, { action: 'test' | 'test-config' }>;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <>
      <form
        id="source-form"
        autoComplete="off"
        className="-m-1 flex min-w-0 flex-col gap-3 overflow-y-auto p-1"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && submit) {
            run(submit);
          }
        }}
      >
        <Field label={t('sources.name')} required>
          <Input ref={nameRef} autoFocus={!editing} value={name} disabled={busy} maxLength={80} onChange={(event) => onNameChange(event.target.value)} />
        </Field>
        {children}
      </form>
      <DialogFooter>
        <Button
          variant="outline"
          className="mr-auto"
          disabled={busy || !test}
          onClick={() => {
            if (test) {
              run(test);
            }
          }}
        >
          {t('sources.test')}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={cancel}>{t('providers.cancel')}</Button>
        <Button type="submit" form="source-form" disabled={busy || !submit}>{t(editing ? 'providers.save' : 'sources.add')}</Button>
      </DialogFooter>
    </>
  );
}
