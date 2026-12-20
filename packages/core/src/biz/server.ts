import { serverLogEntry, serverLogLimit } from '@foundry/contracts';
import type { ServerInfo, ServerLogEntry } from '@foundry/contracts';
import { readLogTail } from '../infra/server-log';

export interface ServerOptions {
  url: string;
  root: string;
  logs: string;
}

const levels = new Map([[20, 'debug'], [30, 'info'], [40, 'warn'], [50, 'error'], [60, 'fatal']]);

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
  // The schema strips private fields from old and new log files alike.
  const time = typeof record.time === 'string' ? Date.parse(record.time) : record.time;
  const level = typeof record.level === 'number' ? levels.get(record.level) : record.level;
  return serverLogEntry.safeParse({ ...record, time, level, message: record.msg }).data;
}

export function createServerService({ url, root, logs }: ServerOptions) {
  return {
    info(): ServerInfo {
      return { url, dataDirectory: root };
    },
    async logs() {
      const entries: ServerLogEntry[] = [];
      for await (const line of readLogTail(logs)) {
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
