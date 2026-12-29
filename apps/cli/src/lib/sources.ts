import { readFile } from 'node:fs/promises';
import process from 'node:process';
import { text } from 'node:stream/consumers';
import { ApiError } from '@foundry/client';
import { d1Credentials, dataSourceId, sourceAction } from '@foundry/contracts';
import type { SourceAction } from '@foundry/contracts';
import { runWithClient } from './operation';
import { failure, output } from './output';

export const id = { type: 'positional', description: 'Data source ID' } as const;
export const file = { type: 'string', required: true, description: 'Connection JSON file or - for stdin' } as const;

async function read(source: string) {
  const raw = source === '-' ? await text(process.stdin) : await readFile(source, 'utf8');
  try {
    return JSON.parse(raw);
  } catch {
    throw new ApiError('INVALID_JSON', 'Expected a JSON object');
  }
}

export function sourceRunner(entry?: URL) {
  return async (
    action: SourceAction['action'] | 'list' | 'get' | 'd1-databases',
    args: { port?: string; json?: boolean; id?: string; file?: string },
  ) => {
    try {
      if (action === 'get') {
        const sourceId = dataSourceId.safeParse(args.id);
        if (!sourceId.success) {
          throw new ApiError('INVALID_SOURCE', 'Check the data source ID');
        }
        const detail = await runWithClient(args.port, entry, ({ sources }) => sources.get(sourceId.data));
        output(detail, args.json, JSON.stringify(detail, null, 2));
        return;
      }
      if (action === 'd1-databases') {
        const credentials = d1Credentials.safeParse(args.file && await read(args.file));
        if (!credentials.success) {
          throw new ApiError('INVALID_SOURCE', 'Provide a Cloudflare account ID and API token');
        }
        const databases = await runWithClient(args.port, entry, ({ sources }) => sources.d1Databases(credentials.data));
        output(databases, args.json, JSON.stringify(databases, null, 2));
        return;
      }
      const input = action === 'list'
        ? undefined
        : sourceAction.safeParse({
            action,
            ...(args.id && { id: args.id }),
            ...(args.file && { [action === 'edit' ? 'changes' : 'source']: await read(args.file) }),
          });
      if (input && !input.success) {
        throw new ApiError('INVALID_SOURCE', 'Check the source ID and connection fields');
      }
      const result = await runWithClient(args.port, entry, ({ sources }) =>
        input ? sources.execute(input.data) : sources.list());
      output(result, args.json, JSON.stringify(result, null, 2));
    } catch (error) {
      failure(error, args.json, 'SOURCES_FAILED');
    }
  };
}
export type RunSource = ReturnType<typeof sourceRunner>;
