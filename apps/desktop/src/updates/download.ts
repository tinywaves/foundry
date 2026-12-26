import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { rename } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { Installer } from '../../../desktop-updates';
import { installerName, releasesURL } from './releases';
import type { RequestUpdate } from './releases';

async function verifyInstaller(file: string, checksum: string, signal: AbortSignal) {
  const hash = createHash('sha256');
  const stream = createReadStream(file, { signal });
  for await (const chunk of stream) {
    hash.update(chunk);
  }
  if (hash.digest('hex') !== checksum) {
    throw new Error('Installer checksum mismatch');
  }
}

export async function downloadInstaller(
  request: RequestUpdate,
  signal: AbortSignal,
  directory: string,
  suffix: string,
  installer: Installer,
  progress: (received: number) => void,
  verifying: () => void,
): Promise<string> {
  const { version, size } = installer;
  const base = `${releasesURL}/download/v${version}`;
  const name = installerName(version, suffix);
  const sums = await request(`${base}/SHA256SUMS`, signal);
  if (!sums.ok) {
    throw new Error('Missing release checksums');
  }
  const body = await sums.text();
  const line = body.split(/\r?\n/).find((entry) => entry.slice(64) === `  ${name}`);
  const checksum = line?.slice(0, 64);
  if (!checksum || !(/^[\da-f]{64}$/).test(checksum)) {
    throw new Error('Invalid installer checksum');
  }

  const partial = path.join(directory, 'download.part');
  const response = await request(`${base}/${name}`, signal);
  if (!response.ok || !response.body) {
    throw new Error('Could not download installer');
  }
  let received = 0;
  let percent = 0;
  async function* track(stream: AsyncIterable<Uint8Array>) {
    for await (const chunk of stream) {
      received += chunk.byteLength;
      if (received > size) {
        throw new Error('Installer exceeds release size');
      }
      const next = Math.floor(received / size * 100);
      if (next !== percent) {
        percent = next;
        progress(received);
      }
      yield chunk;
    }
  }
  await pipeline(response.body, track, createWriteStream(partial, { flags: 'wx', mode: 0o600 }), { signal });
  if (received !== size) {
    throw new Error('Incomplete installer');
  }
  verifying();
  await verifyInstaller(partial, checksum, signal);
  signal.throwIfAborted();
  const file = path.join(directory, name);
  await rename(partial, file);
  return file;
}
