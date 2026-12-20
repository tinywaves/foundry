import { z } from 'zod';
import { providerId, providerProtocol } from './providers';
import { settingKey } from './settings';

export const serverPath = '/api/v1/server';
export const serverInfoResponse = z.object({
  url: z.url({ protocol: /^http$/, hostname: /^127\.0\.0\.1$/ }),
  dataDirectory: z.string().min(1),
});
export type ServerInfo = z.infer<typeof serverInfoResponse>;

export const serverLogLimit = 50;
export const serverLogLevel = z.enum(['debug', 'info', 'warn', 'error', 'fatal']);
export const serverLogErrorCode = z.enum([
  'EACCES',
  'EADDRINUSE',
  'EADDRNOTAVAIL',
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'EIO',
  'EISDIR',
  'ELOOP',
  'EMFILE',
  'ENETUNREACH',
  'ENOENT',
  'ENOSPC',
  'ENOTDIR',
  'ENOTFOUND',
  'EPERM',
  'EPIPE',
  'EROFS',
  'ETIMEDOUT',
  'CERT_HAS_EXPIRED',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
  'UND_ERR_SOCKET',
  'SQLITE_BUSY',
  'SQLITE_CANTOPEN',
  'SQLITE_CORRUPT',
  'SQLITE_ERROR',
  'SQLITE_FULL',
  'SQLITE_IOERR',
  'SQLITE_NOTADB',
  'SQLITE_READONLY',
  'UNSUPPORTED_MIGRATION_HISTORY',
  'UNRECOGNIZED_DATABASE',
  'TIMEOUT',
  'HTTP_ERROR',
  'INVALID_JSON',
  'INVALID_MODEL_LIST',
  'INVALID_PAGINATION_CURSOR',
  'NETWORK_ERROR',
  'SYSTEM_PROXY_UNAVAILABLE',
  'INVALID_PROXY',
  'PROXY_ERROR',
  'UNKNOWN_ERROR',
]);
export const serverLogFields = z.object({
  key: settingKey.optional(),
  providerId: providerId.optional(),
  protocol: providerProtocol.optional(),
  viaProxy: z.boolean().optional(),
  host: z.string().max(260).regex(/^(?:[\w.-]+|\[[\da-f:]+\])(?::\d{1,5})?$/i).optional(),
  method: z.enum(['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH']).optional(),
  route: z.string().max(100).regex(/^\/api\/[A-Za-z0-9/:*-]+$/).optional(),
  status: z.int().min(100).max(599).optional(),
  durationMs: z.int().nonnegative().optional(),
  code: z.enum(['OPEN_FAILED', 'FILE_PICKER_FAILED', 'FILE_PICKER_UNAVAILABLE', 'INVALID_ICON', 'INTERNAL_ERROR']).optional(),
  errorType: z.enum(['Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'SqliteError', 'ZodError']).catch('Error').optional(),
  errorCode: serverLogErrorCode.optional(),
});
export type ServerLogFields = z.infer<typeof serverLogFields>;
export const serverLogEntry = serverLogFields.extend({
  time: z.int().min(0).max(8_640_000_000_000_000),
  level: serverLogLevel,
  message: z.enum([
    'Server ready',
    'Server stopped',
    'Setting changed',
    'Provider changed',
    'Model discovery failed',
    'Request completed',
    'Request failed',
    'Server failed',
    'Database initialization failed',
  ]),
});
export type ServerLogEntry = z.infer<typeof serverLogEntry>;
export const serverLogsResponse = z.array(serverLogEntry).max(serverLogLimit);
