import { z } from 'zod';
import { d1DatabasesPath, dataSourcesPath } from './data-sources';
import { backupPath } from './backup';
import { providersPath } from './providers';
import { settingsPath } from './settings';

export const diagnosticsPath = '/api/v1/diagnostics';
export const traceHeader = 'X-Foundry-Trace-Id';
export const requestHeader = 'X-Foundry-Request-Id';
export const clientHeader = 'X-Foundry-Client';
export const traceId = z.uuidv4();

export const webRequestRoute = z.enum([
  dataSourcesPath,
  `${dataSourcesPath}/:id`,
  d1DatabasesPath,
  backupPath,
  `${backupPath}/create`,
  `${backupPath}/inspect`,
  `${backupPath}/restore`,
  providersPath,
  `${providersPath}/:id`,
  `${providersPath}/:id/enabled`,
  `${providersPath}/:id/models`,
  `${providersPath}/models`,
  settingsPath,
  `${settingsPath}/:key`,
  `${settingsPath}/fonts`,
]);

export const webDiagnostic = z.strictObject({
  event: z.enum([
    'web.ready',
    'web.error',
    'web.rejection',
    'web.request.failed',
    'web.request.cancelled',
    'web.response.invalid',
    'web.stream.opened',
    'web.stream.retrying',
    'web.stream.reconnected',
    'web.stream.invalid',
  ]),
  traceId,
  requestId: traceId.optional(),
  observedAt: z.int().nonnegative().optional(),
  route: webRequestRoute.optional(),
  method: z.enum(['GET', 'POST', 'PUT', 'DELETE']).optional(),
  status: z.int().min(100).max(599).optional(),
  durationMs: z.int().nonnegative().optional(),
  errorType: z.enum(['Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'AbortError', 'TimeoutError', 'ZodError']).optional(),
});
export type WebDiagnostic = z.infer<typeof webDiagnostic>;
export const diagnosticsBatchSize = 8;
export const diagnosticsBatch = z.array(webDiagnostic).min(1).max(diagnosticsBatchSize);
