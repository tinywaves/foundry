import { z } from 'zod';
import { dataSourcesPath, providerId, providerProtocol, providersPath, settingKey, settingsPath, traceId, webDiagnostic, webRequestRoute } from '@foundry/contracts';
import type { LogEvent } from './events';
import { logErrorCode } from './errors';

export { errorCode } from './errors';
export { levels, type LogEvent } from './events';

export function elapsed(start: number) {
  return Math.round(performance.now() - start);
}

export function resolveTraceId(value?: string | null) {
  // eslint-disable-next-line n/no-unsupported-features/node-builtins -- Web Crypto is available in browsers and the supported Node 22 builds.
  return value && traceId.safeParse(value).success ? value : crypto.randomUUID();
}

export function requestDetails(path: string, method = 'GET') {
  let route = webRequestRoute.safeParse(path).data;
  if (!route && path.startsWith(`${providersPath}/`)) {
    const [, ...suffix] = path.slice(providersPath.length + 1).split('/');
    route = webRequestRoute.safeParse([providersPath, ':id', ...suffix].join('/')).data;
  } else if (!route && path.startsWith(`${dataSourcesPath}/`)) {
    route = `${dataSourcesPath}/:id`;
  } else if (!route && path.startsWith(`${settingsPath}/`)) {
    route = `${settingsPath}/:key`;
  }
  return { route, method: webDiagnostic.shape.method.safeParse(method).data };
}

export function errorType(error: unknown) {
  return error instanceof Error ? webDiagnostic.shape.errorType.safeParse(error.name).data ?? 'Error' : undefined;
}

const count = z.int().nonnegative();
const fields = {
  key: settingKey,
  providerId,
  protocol: providerProtocol,
  viaProxy: z.boolean(),
  host: z.string().max(260).regex(/^(?:[\w.-]+|\[[\da-f:]+\])(?::\d{1,5})?$/i),
  port: z.int().min(1).max(65_535),
  method: z.enum(['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH']),
  route: z.string().max(100).regex(/^\/[A-Z0-9/.:*-]*$/i),
  status: z.int().min(100).max(599),
  durationMs: count,
  observedAt: count,
  count,
  page: count,
  size: count,
  exitCode: z.int(),
  targetVersion: z.string().max(64).regex(/^\d+\.\d+\.\d+(?:-beta\.\d+)?$/),
  action: z.enum(['create', 'update', 'delete', 'toggle', 'set', 'reset', 'read', 'preview', 'discover']),
  command: z.enum([
    'data source',
    'data backup',
    'data inspect',
    'data restore',
    'providers list',
    'providers get',
    'providers add',
    'providers edit',
    'providers enable',
    'providers disable',
    'providers delete',
    'providers models',
    'settings list',
    'settings get',
    'settings set',
    'settings reset',
    'settings fonts',
    'web',
  ]),
  client: z.enum(['cli', 'web', 'desktop']),
  connectionId: traceId,
  code: z.enum([
    'SOURCE_AUTH',
    'SOURCE_D1_ROUTE',
    'SOURCE_D1_NOT_FOUND',
    'SOURCE_D1_LIMIT',
    'SOURCE_D1_OVERLOADED',
    'SOURCE_D1_ERROR',
    'SOURCE_SCHEMA',
    'SOURCE_UNAVAILABLE',
    'SOURCE_CHANGED',
    'SOURCE_BUSY',
    'INVALID_SOURCE',
    'SOURCE_DUPLICATE',
    'SOURCE_CONFIG',
    'SOURCE_SAVE',
    'PROVIDER_CHANGED',
    'INVALID_BACKUP',
    'BACKUP_TOO_LARGE',
    'UNSUPPORTED_BACKUP',
    'BACKUP_CHANGED',
    'BACKUP_FAILED',
    'RECOVERY_FAILED',
    'INVALID_ICON',
    'INVALID_JSON',
    'INVALID_SETTING',
    'SETTING_NOT_FOUND',
    'INVALID_PROVIDER',
    'INVALID_PROVIDER_ID',
    'REENTER_CREDENTIALS',
    'PROVIDER_NOT_FOUND',
    'PROVIDER_DISABLED',
    'PROVIDER_IN_USE',
    'FORBIDDEN',
    'NOT_FOUND',
    'INTERNAL_ERROR',
    'HTTP_ERROR',
  ]),
  errorType: z.union([webDiagnostic.shape.errorType, z.literal('SqliteError')]),
  errorCode: logErrorCode,
};

export type LogFields = Partial<{
  [K in keyof typeof fields]: K extends 'code' | 'command' | 'client' | 'method' | 'errorType' ? string : z.input<typeof fields[K]>
}>;
export type Log = (event: LogEvent, fields?: LogFields, error?: unknown) => void;

// Validate fields independently so an unknown code cannot hide the rest of a failure.
export function safeFields(input: LogFields) {
  const result: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(input)) {
    if (!Object.hasOwn(fields, name)) {
      continue;
    }

    const parsed = fields[name as keyof LogFields].safeParse(value);
    if (parsed.success) {
      result[name] = parsed.data;
    }
  }
  return result;
}
