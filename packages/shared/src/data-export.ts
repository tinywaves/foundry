import type { AgentRecord } from './agents';
import type { Instruction } from './instructions';
import type { FoundrySettings } from './settings';

export const DATA_BACKUP_FORMAT = 'foundry.data';
export const DATA_BACKUP_VERSION = 3;
export const DATA_BACKUP_ENTRY = 'data/foundry.json';

export interface DataExportInput {
  passphrase: string;
}

export interface FoundryData {
  settings: FoundrySettings;
  instructions: Instruction[];
  agents: Array<Pick<AgentRecord, 'id' | 'instructions'>>;
}

export interface DataBackupFile {
  path: string;
  bytes: number;
  sha256: string;
}

export interface DataBackupManifest {
  format: typeof DATA_BACKUP_FORMAT;
  archiveVersion: typeof DATA_BACKUP_VERSION;
  appVersion: string;
  createdAt: string;
  files: DataBackupFile[];
  directories: string[];
}
