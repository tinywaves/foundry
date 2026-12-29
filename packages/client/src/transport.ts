import {
  dataSourceHeader,
  clientHeader,
  errorResponse,
  requestHeader,
  traceHeader,
  traceId,
} from '@foundry/contracts';
import type { WebDiagnostic } from '@foundry/contracts';
import { elapsed, errorType, requestDetails, resolveTraceId } from '@foundry/logging';

export class ApiError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

export type Diagnostics =
  | { client: 'web'; source?: string; report: (entry: WebDiagnostic) => void }
  | { client: 'cli'; traceId: string };

export function transport(base: string, diagnostics?: Diagnostics) {
  let source = diagnostics?.client === 'web' ? diagnostics.source : undefined;
  return async function request<T>(path: string, schema: { parse: (data: unknown) => T }, options?: RequestInit): Promise<T> {
    const started = performance.now();
    const trace = diagnostics?.client === 'cli' ? diagnostics.traceId : resolveTraceId();
    const headers = new Headers(options?.headers);
    headers.set(traceHeader, trace);
    if (diagnostics) {
      headers.set(clientHeader, diagnostics.client);
      if (source) {
        headers.set(dataSourceHeader, source);
      }
    }
    let response;
    try {
      response = await fetch(new URL(path, base), {
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(30_000),
        ...options,
        headers,
      });
      if (!response.ok) {
        const text = await response.text();
        if (response.headers.get('content-type')?.includes('application/json')) {
          const result = errorResponse.safeParse(JSON.parse(text));
          if (result.success) {
            throw new ApiError(result.data.error.code, result.data.error.message);
          }
        }
        throw new ApiError('HTTP_ERROR', `Server returned HTTP ${response.status}`);
      }
      if (diagnostics?.client === 'cli') {
        source ??= response.headers.get(dataSourceHeader) ?? undefined;
      }
      return schema.parse(await response.json());
    } catch (error) {
      // The server already recorded normal API failures. Capture failures only the client can see.
      if (diagnostics?.client === 'web' && (!(error instanceof ApiError) || error.code === 'HTTP_ERROR')) {
        const type = errorType(error);
        diagnostics.report({
          event: type === 'AbortError' ? 'web.request.cancelled' : (response ? 'web.response.invalid' : 'web.request.failed'),
          ...requestDetails(path, options?.method),
          traceId: trace,
          status: response?.status,
          requestId: traceId.safeParse(response?.headers.get(requestHeader)).data,
          durationMs: elapsed(started),
          errorType: type,
        });
      }
      throw error;
    }
  };
}
export type Transport = ReturnType<typeof transport>;
