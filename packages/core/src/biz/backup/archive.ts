import { Buffer } from 'node:buffer';
import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto';
import { backupLimit, backupPassword, backupSnapshot, parseModelSelection, sitesModel } from '@foundry/contracts';
import type { BackupSnapshot } from '@foundry/contracts';
import { ServiceError } from '../../infra/service-error';
import { validateIcon } from '../providers/icon';

const header = 'FOUNDRY.1.';

function invalid() {
  return new ServiceError('INVALID_BACKUP', 'Check the backup file and password', 400);
}

function deriveKey(password: string, salt: Buffer) {
  if (!backupPassword.safeParse(password).success) {
    throw invalid();
  }
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 32, { N: 65_536, r: 8, p: 2, maxmem: 96 * 1024 * 1024 }, (error, key) => {
      if (error) {
        reject(error);
      } else {
        resolve(key);
      }
    });
  });
}

function validate(data: unknown) {
  const result = backupSnapshot.safeParse(data);
  if (!result.success) {
    throw invalid();
  }
  const { providers, settings } = result.data;
  if (new Set(providers.map((row) => row.id)).size !== providers.length
    || new Set(settings.map((row) => row.key)).size !== settings.length) {
    throw invalid();
  }
  for (const provider of providers) {
    if (provider.icon) {
      validateIcon(provider.icon);
    }
  }
  // A model may come from remote discovery. Restoring must work offline.
  const model = settings.find((row) => row.key === sitesModel);
  const selection = model && parseModelSelection(model.value);
  if (selection && providers.every((row) => !(row.id === selection.providerId && row.enabled))) {
    throw invalid();
  }
  return result.data;
}

export async function encryptBackup(snapshot: BackupSnapshot, password: string) {
  const data = JSON.stringify(validate(snapshot));
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await deriveKey(password, salt);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(header));
  const bytes = Buffer.concat([salt, iv, cipher.update(data), cipher.final(), cipher.getAuthTag()]);
  const archive = header + bytes.toString('base64');
  if (archive.length > backupLimit) {
    throw new ServiceError('BACKUP_TOO_LARGE', 'The backup exceeds 64 MiB', 400);
  }
  return archive;
}

export async function decryptBackup(archive: string, password: string) {
  if (!archive.startsWith(header)) {
    if ((/^FOUNDRY\.\d+\./).test(archive)) {
      throw new ServiceError('UNSUPPORTED_BACKUP', 'Unsupported backup format version', 400);
    }
    throw invalid();
  }
  const payload = archive.slice(header.length);
  const bytes = Buffer.from(payload, 'base64');
  if (bytes.length <= 44 || bytes.toString('base64') !== payload) {
    throw invalid();
  }
  const key = await deriveKey(password, bytes.subarray(0, 16));
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(16, 28), { authTagLength: 16 });
    decipher.setAAD(Buffer.from(header));
    decipher.setAuthTag(bytes.subarray(-16));
    const data = Buffer.concat([decipher.update(bytes.subarray(28, -16)), decipher.final()]);
    return validate(JSON.parse(data.toString('utf8')));
  } catch {
    throw invalid();
  }
}
