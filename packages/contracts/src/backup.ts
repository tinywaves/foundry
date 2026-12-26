import { z } from 'zod';
import { providerId, providerInput } from './providers';
import { settingChange } from './settings';

export const backupPath = '/api/v1/backup';
export const backupLimit = 64 * 1024 * 1024;
export const backupPassword = z.string().max(1024).refine((value) => value.trim().length > 0 && !(/[\r\n]/).test(value));

const timestamp = z.int().nonnegative().max(8_640_000_000_000_000);
const timestamps = { createdAt: timestamp, updatedAt: timestamp };
const metadata = z.strictObject({
  createdAt: timestamp,
  appVersion: z.string().min(1).max(64),
});

const provider = providerInput.extend({
  ...timestamps,
  id: providerId,
  enabled: providerInput.shape.enabled.unwrap(),
  website: providerInput.shape.website.unwrap(),
  description: providerInput.shape.description.unwrap(),
  icon: providerInput.shape.icon.unwrap(),
  apiKey: providerInput.shape.apiKey.unwrap(),
  models: providerInput.shape.models.unwrap(),
});

// Only Core handles this unencrypted payload. The public API transfers the sealed file.
export const backupSnapshot = metadata.extend({
  providers: z.array(provider),
  settings: z.array(settingChange.safeExtend(timestamps)),
});
export type BackupSnapshot = z.infer<typeof backupSnapshot>;

export const backupSummary = z.strictObject({
  providers: z.int().nonnegative(),
  settings: z.int().nonnegative(),
});
export type BackupSummary = z.infer<typeof backupSummary>;
const archive = z.string().min(1).max(backupLimit);
const revision = z.string().regex(/^[a-f0-9]{64}$/);
export const backupCreate = z.strictObject({ password: backupPassword });
export const backupInspect = backupCreate.extend({ archive });
export const backupRestore = backupInspect.extend({ revision });
export type BackupInspect = z.infer<typeof backupInspect>;
export type BackupRestore = z.infer<typeof backupRestore>;

export const backupCreated = metadata.extend({ archive, summary: backupSummary });
export const backupPreview = metadata.extend({
  summary: backupSummary,
  current: backupSummary,
  removedProviders: z.array(z.string()),
  revision,
});
export type BackupPreview = z.infer<typeof backupPreview>;
export const backupRestored = z.strictObject({
  summary: backupSummary,
  recoveryFile: z.string().nullable(),
});

export function backupFilename(createdAt: number) {
  const stamp = new Date(createdAt).toISOString().slice(0, 19).replace('T', '-').replaceAll(':', '');
  return `foundry-${stamp}.foundry`;
}
