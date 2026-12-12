export type DataImportErrorCode = 'INVALID_BACKUP' | 'INVALID_PASSPHRASE' | 'IMPORT_FAILED' | 'IMPORT_CHANGED' | 'AGENT_APPLY_FAILED';

export interface DataImportResult {
  status: 'imported';
  agentRevision: string;
}

export interface CompleteDataImportInput {
  apply: boolean;
  agentRevision: string;
}
