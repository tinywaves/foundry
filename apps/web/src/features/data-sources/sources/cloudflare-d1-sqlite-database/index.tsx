import { sourceInput } from '@foundry/contracts';
import type { SourceDetail } from '@foundry/contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PasswordInput } from '#components/password-input/index';
import { Field } from '#components/ui/field';
import { Input } from '#components/ui/input';
import { SourceForm } from '../../source-form';
import type { SourceFormProps } from '../../source-form';
import { D1DatabaseInput } from './database-input';

export { D1ConfigInfo } from './config-info';

export function CloudflareD1SQLiteDatabase({ entry, nameRef, busy, cancel, run }: SourceFormProps & {
  entry?: Extract<SourceDetail, { from: 'cloudflare-d1' }>;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(entry?.name ?? '');
  const [accountId, setAccountId] = useState(entry?.config.accountId ?? '');
  const [databaseId, setDatabaseId] = useState(entry?.config.databaseId ?? '');
  const [apiToken, setApiToken] = useState(entry?.config.apiToken ?? '');
  const draft = sourceInput.safeParse({ name, from: 'cloudflare-d1', config: { accountId, databaseId, apiToken } }).data;
  const changes = entry && draft && {
    name: draft.name,
    ...(draft.config.accountId !== entry.config.accountId && { accountId: draft.config.accountId }),
    ...(draft.config.databaseId !== entry.config.databaseId && { databaseId: draft.config.databaseId }),
    ...(draft.config.apiToken !== entry.config.apiToken && { apiToken: draft.config.apiToken }),
  };
  return (
    <SourceForm
      nameRef={nameRef}
      name={name}
      onNameChange={setName}
      busy={busy}
      cancel={cancel}
      run={run}
      editing={!!entry}
      test={draft && { action: 'test-config', source: draft }}
      submit={changes ? { action: 'edit', id: entry.id, changes } : (draft && { action: 'add', source: draft })}
    >
      <Field label="Account ID" required>
        <Input value={accountId} disabled={busy} spellCheck={false} onChange={(event) => setAccountId(event.target.value)} />
      </Field>
      <Field label="API Token" required>
        <PasswordInput
          value={apiToken}
          disabled={busy}
          maxLength={1024}
          showLabel={t('sources.show')}
          hideLabel={t('sources.hide')}
          onChange={(event) => setApiToken(event.target.value)}
        />
      </Field>
      <D1DatabaseInput value={databaseId} onChange={setDatabaseId} accountId={accountId} apiToken={apiToken} disabled={busy} />
    </SourceForm>
  );
}
