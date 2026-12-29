import { sourceEdit } from '@foundry/contracts';
import type { DataSource } from '@foundry/contracts';
import { useState } from 'react';
import { SourceForm } from '../source-form';
import type { SourceFormProps } from '../source-form';

export function LocalSQLite({ entry, ...props }: SourceFormProps & {
  entry: Extract<DataSource, { from: 'local-sqlite' }>;
}) {
  const [name, setName] = useState(entry.name);
  const changes = sourceEdit.safeParse({ name });
  return (
    <SourceForm
      {...props}
      name={name}
      onNameChange={setName}
      editing
      test={{ action: 'test', id: entry.id }}
      submit={changes.success ? { action: 'edit', id: entry.id, changes: changes.data } : undefined}
    />
  );
}
