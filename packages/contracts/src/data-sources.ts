import { z } from 'zod';

export const dataSourcesPath = '/api/v1/data-sources';
export const d1DatabasesPath = `${dataSourcesPath}/d1/databases`;
export const dataSourceHeader = 'X-Foundry-Source';
export const dataSourceId = z.union([z.literal('local'), z.uuidv4()]);
const name = z.string().trim().min(1).max(80);
const token = z.string().trim().regex(/^[\u{21}-\u{7E}]{1,1024}$/u);
const d1Id = z.string().trim().min(1).toLowerCase();
export const d1Address = z.strictObject({
  accountId: d1Id,
  databaseId: d1Id,
});
export const d1Config = d1Address.extend({ apiToken: token });
export const d1Credentials = d1Config.pick({ accountId: true, apiToken: true });
export const d1Databases = z.array(z.strictObject({ id: d1Id, name: z.string().min(1) }));
export type D1Credentials = z.infer<typeof d1Credentials>;
export type D1Database = z.infer<typeof d1Databases>[number];
export const sourceInput = z.strictObject({
  name,
  from: z.literal('cloudflare-d1'),
  config: d1Config,
});
export const sourceEdit = d1Config.partial().extend({ name });
export const sourceAction = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('add'), source: sourceInput }),
  z.strictObject({ action: z.literal('edit'), id: dataSourceId, changes: sourceEdit }),
  z.strictObject({ action: z.literal('test'), id: dataSourceId }),
  z.strictObject({ action: z.literal('test-config'), source: sourceInput }),
  z.strictObject({ action: z.literal('switch'), id: dataSourceId }),
  z.strictObject({ action: z.literal('remove'), id: dataSourceId }),
  z.strictObject({ action: z.literal('repair') }),
]);
const localSource = z.strictObject({ id: z.literal('local'), name, from: z.literal('local-sqlite'), config: z.strictObject({}) });
const d1Source = sourceInput.extend({ id: z.uuidv4() });
export const sourceDetail = z.discriminatedUnion('from', [localSource, d1Source]);
const source = z.discriminatedUnion('from', [localSource, d1Source.extend({ config: d1Address })]);
export const sourceStatus = z.strictObject({
  active: dataSourceId,
  sources: z.array(source),
  problem: z.string().nullable(),
});
export type SourceStatus = z.infer<typeof sourceStatus>;
export type DataSource = SourceStatus['sources'][number];
export type SourceDetail = z.infer<typeof sourceDetail>;
export type SourceInput = z.infer<typeof sourceInput>;
export type SourceAction = z.infer<typeof sourceAction>;

// Bind requests and restore previews to the saved connection and its current address.
export function sourceTarget(id: string, entry: Pick<DataSource, 'from' | 'config'>) {
  if (entry.from === 'local-sqlite') {
    return id;
  }
  const { accountId, databaseId } = entry.config;
  return `${id}:${encodeURIComponent(JSON.stringify([accountId, databaseId]))}`;
}

export const cloudflareD1Name = 'Cloudflare D1 SQLite Database';
export const sourceAdapters = [
  { id: 'local-sqlite', name: 'Local SQLite', fields: [] },
  { id: 'cloudflare-d1', name: cloudflareD1Name, fields: ['accountId', 'databaseId', 'apiToken'] },
] as const;
