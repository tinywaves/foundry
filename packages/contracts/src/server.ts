import { z } from 'zod';
import { settingKey } from './settings';

export const serverPath = '/api/v1/server';
export const serverInfoResponse = z.object({
  url: z.url({ protocol: /^http$/, hostname: /^127\.0\.0\.1$/ }),
  dataDirectory: z.string().min(1),
});
export type ServerInfo = z.infer<typeof serverInfoResponse>;

export const serverLogLimit = 50;
export const serverLogEntry = z.object({
  time: z.int().min(0).max(8_640_000_000_000_000),
  level: z.enum(['info', 'error']),
  message: z.enum([
    'Server ready',
    'Server stopped',
    'Setting changed',
    'Provider changed',
    'Request failed',
    'Server failed',
    'Database initialization failed',
  ]),
  key: settingKey.optional(),
});
export type ServerLogEntry = z.infer<typeof serverLogEntry>;
export const serverLogsResponse = z.array(serverLogEntry).max(serverLogLimit);
