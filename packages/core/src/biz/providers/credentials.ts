import { Buffer } from 'node:buffer';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import type { Log } from '@foundry/logging';

export function credentialStore(file: string, log?: Log) {
  function key(canCreate: boolean) {
    try {
      return readFileSync(file);
    } catch (error) {
      if (!canCreate || (error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
      const value = randomBytes(32);
      writeFileSync(file, value, { mode: 0o600, flag: 'wx' });
      return value;
    }
  }
  return {
    seal(id: string, apiKey: string | null) {
      if (!apiKey) {
        return null;
      }
      log?.('providers.credentials', { action: 'seal', providerId: id });
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key(true), iv);
      cipher.setAAD(Buffer.from(id));
      const data = cipher.update(apiKey);
      return Buffer.concat([iv, data, cipher.final(), cipher.getAuthTag()]).toString('base64');
    },
    read({ id, apiKey }: { id: string; apiKey: string | null }) {
      if (!apiKey) {
        return null;
      }
      log?.('providers.credentials', { action: 'read', providerId: id });
      const data = Buffer.from(apiKey, 'base64');
      const cipher = createDecipheriv('aes-256-gcm', key(false), data.subarray(0, 12));
      cipher.setAAD(Buffer.from(id));
      cipher.setAuthTag(data.subarray(-16));
      const decrypted = Buffer.concat([cipher.update(data.subarray(12, -16)), cipher.final()]);
      return decrypted.toString('utf8');
    },
  };
}
