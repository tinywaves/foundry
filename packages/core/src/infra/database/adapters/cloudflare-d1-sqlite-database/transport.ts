import { APIError } from 'cloudflare/core/error';
import type { DatabaseListResponse, DatabaseRawResponse } from 'cloudflare/resources/d1';
import { cloudflareD1Name, d1Databases } from '@foundry/contracts';
import type { D1Credentials, D1Database, SourceInput } from '@foundry/contracts';
import { ServiceError } from '../../../service-error';

export interface Statement {
  sql: string;
  params?: unknown[];
}

function unavailable() {
  return new ServiceError('SOURCE_UNAVAILABLE', 'Cannot reach the database. Check the connection and try again', 503);
}

// Cloudflare can report an authorization failure inside a request-header error.
const authCodes = new Set([6111, 7403, 9109, 10_000, 10_001]);

function d1Error(status: number | undefined, errors: unknown, token?: string) {
  const details = Array.isArray(errors)
    ? errors.flatMap((error) => (Array.isArray(error?.error_chain) ? [error, ...error.error_chain] : [error]))
    : [];
  const messages = details.map((error) => error?.message)
    .filter((message): message is string => typeof message === 'string' && !!message.trim());
  const isAuthError = details.some((error) => authCodes.has(Number(error?.code)));
  if (isAuthError || (messages.length === 0 && (status === 401 || status === 403))) {
    return new ServiceError('SOURCE_AUTH', `The API token is invalid or lacks permissions for ${cloudflareD1Name}`, 400);
  }
  // Only discovery and setup can expose a Cloudflare reason. Workspace SQL may contain secrets.
  if (token) {
    for (const error of details) {
      switch (Number(error?.code)) {
        case 7003: {
          return new ServiceError('SOURCE_D1_ROUTE', `Cannot locate the ${cloudflareD1Name}. Check the Account ID and Database ID`, 400);
        }
        case 7404: {
          return new ServiceError('SOURCE_D1_NOT_FOUND', `${cloudflareD1Name} not found. Check the Database ID and the account it belongs to`, 404);
        }
        case 7406: {
          return new ServiceError('SOURCE_D1_LIMIT', `This account has reached its ${cloudflareD1Name} limit`, 400);
        }
        case 7429: {
          return new ServiceError('SOURCE_D1_OVERLOADED', `The ${cloudflareD1Name} is busy. Try again later`, 503);
        }
      }
    }
    const reason = messages.join(' ').replaceAll(token, '[redacted]').replaceAll(/\p{Cc}+/gu, ' ').trim();
    if (reason) {
      return new ServiceError('SOURCE_D1_ERROR', reason, 503);
    }
  }
  return unavailable();
}

async function databaseClient(apiToken: string) {
  const { default: Cloudflare } = await import('cloudflare');
  return new Cloudflare({
    apiToken,
    // Use Cloudflare's default endpoint and only this connection's credentials.
    baseURL: null,
    apiKey: null,
    apiEmail: null,
    userServiceKey: null,
    fetchOptions: { redirect: 'error' },
    timeout: 15_000,
    // A failed response does not mean a write was rolled back.
    maxRetries: 0,
    logLevel: 'off',
  }).d1.database;
}

// Keep the response envelope because a successful HTTP status can still carry database errors.
async function d1Response(request: () => Promise<Response>, token?: string) {
  let payload;
  try {
    const response = await request();
    payload = await response.json();
  } catch (error) {
    throw error instanceof APIError ? d1Error(error.status, error.errors, token) : unavailable();
  }
  if (payload?.success !== true || payload.errors?.length || !Array.isArray(payload.result)) {
    throw d1Error(undefined, payload?.errors, token);
  }
  return payload;
}

export async function listD1Databases({ accountId, apiToken }: D1Credentials, signal?: AbortSignal) {
  const client = await databaseClient(apiToken);
  const databases: D1Database[] = [];
  const perPage = 100;
  const timeout = AbortSignal.timeout(30_000);
  const options = { signal: signal ? AbortSignal.any([signal, timeout]) : timeout };
  for (let page = 1; ; page++) {
    const { result, result_info: info } = await d1Response(() =>
      client.list({ account_id: accountId, page, per_page: perPage }, options).asResponse(), apiToken);
    const parsed = d1Databases.safeParse(result.map((item: DatabaseListResponse | null) => ({ id: item?.uuid, name: item?.name })));
    if (!parsed.success) {
      throw unavailable();
    }
    databases.push(...parsed.data);
    const pages = info?.total_pages ?? Math.ceil(info?.total_count / (info?.per_page ?? perPage));
    if (result.length === 0 || (Number.isFinite(pages) ? page >= pages : result.length < perPage)) {
      return databases;
    }
  }
}

// The REST API accepts string parameters. Preserve SQL NULL and the numeric
// affinity of Drizzle expressions without interpolating any user input.
function bind({ sql, params = [] }: Statement) {
  if (params.length === 0) {
    return { sql, params: [] };
  }
  const values: string[] = [];
  let index = 0;
  const statement = sql.replaceAll('?', () => {
    const value = params[index++];
    if (value === null) {
      return 'NULL';
    }
    if (typeof value === 'number' && Number.isSafeInteger(value)) {
      values.push(String(value));
      return 'CAST(? AS INTEGER)';
    }
    if (typeof value !== 'string') {
      throw unavailable();
    }
    values.push(value);
    return '?';
  });
  if (index !== params.length) {
    throw unavailable();
  }
  return { sql: statement, params: values };
}

// The raw endpoint returns ordered columns, as expected by Drizzle's SQLite proxy.
export async function d1Transport(config: SourceInput['config']) {
  const { accountId, databaseId, apiToken } = config;
  const client = await databaseClient(apiToken);
  const lifetime = new AbortController();
  let setupToken: string | undefined = apiToken;
  async function batch(queries: Statement[]): Promise<unknown[][][]> {
    type RawResult = DatabaseRawResponse & { errors?: unknown; error?: string };
    const statements = queries.map((query) => bind(query));
    const input = statements.length === 1 ? statements[0] : { batch: statements };
    const { result: results } = await d1Response(() => client.raw(databaseId, { account_id: accountId, ...input }, {
      signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(15_000)]),
    }).asResponse(), setupToken);
    if (results.length !== queries.length) {
      throw unavailable();
    }
    return results.map((result: RawResult | null) => {
      if (result?.success !== true) {
        throw d1Error(undefined, result?.errors ?? [{ message: result?.error }], setupToken);
      }
      const rows = result.results?.rows;
      if (!Array.isArray(rows) || rows.some((row: unknown) => !Array.isArray(row))) {
        throw unavailable();
      }
      return rows;
    });
  }
  return {
    finishSetup() {
      setupToken = undefined;
    },
    batch,
    query: async (sql: string, params?: unknown[]) => {
      const [rows] = await batch([{ sql, params }]);
      return rows;
    },
    close: () => lifetime.abort(),
  };
}
export type D1Transport = Awaited<ReturnType<typeof d1Transport>>;
