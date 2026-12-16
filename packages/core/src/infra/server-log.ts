import { Buffer } from 'node:buffer';
import { open } from 'node:fs/promises';

const tailBytes = 64 * 1024;

export async function readLogTail(file: string) {
  let handle;
  try {
    handle = await open(file, 'r');
    const { size } = await handle.stat();
    const start = Math.max(0, size - tailBytes);
    const buffer = Buffer.alloc(size - start);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, start);
    const lines = buffer.toString('utf8', 0, bytesRead).split('\n');
    // Only parse complete records, even during an append or a partial read.
    return lines.slice(start > 0 ? 1 : 0, -1).toReversed();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw error;
  } finally {
    await handle?.close();
  }
}
