import { serverLogEntry, serverLogLimit } from '@foundry/contracts';
import type { ServerInfo, ServerLogEntry } from '@foundry/contracts';
import { readLogTail } from '../infra/server-log';

export interface ServerOptions {
  url: string;
  root: string;
  logFile: string;
}

function parseEntry(line: string) {
  let record;
  try {
    record = JSON.parse(line);
  } catch {
    return;
  }
  if (record?.service !== 'foundry') {
    return;
  }
  // Only expose known messages and setting keys. Raw errors can include local paths.
  const result = serverLogEntry.safeParse({
    time: record.time,
    level: record.level === 30 ? 'info' : (record.level === 50 ? 'error' : undefined),
    message: record.msg,
    key: record.key,
  });
  return result.data;
}

export function createServerService({ url, root, logFile }: ServerOptions) {
  return {
    info(): ServerInfo {
      return { url, dataDirectory: root };
    },
    async logs() {
      const entries: ServerLogEntry[] = [];
      const lines = await readLogTail(logFile);
      for (const line of lines) {
        const entry = parseEntry(line);
        if (entry) {
          entries.push(entry);
        }
        if (entries.length === serverLogLimit) {
          break;
        }
      }
      return entries;
    },
  };
}
