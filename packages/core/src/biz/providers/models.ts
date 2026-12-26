import { providerModel } from '@foundry/contracts';
import type { ProviderModel, Provider } from '@foundry/contracts';
import { createProviderHttp } from '../../infra/provider-http';
import type { ProviderHttp } from '../../infra/provider-http';
import { elapsed, errorCode } from '@foundry/logging';
import type { Log, LogFields } from '@foundry/logging';

type Source = Pick<Provider, 'protocol' | 'baseUrl' | 'models'> & { id?: string };

class DiscoveryError extends Error {
  constructor(readonly code: NonNullable<LogFields['errorCode']>, readonly status?: number, options?: ErrorOptions) {
    super(code, options);
  }
}

function requestHeaders(protocol: Source['protocol'], apiKey: string | null) {
  const result = new Headers();
  if (protocol === 'anthropic') {
    result.set('anthropic-version', '2023-06-01');
  }
  if (apiKey) {
    if (protocol === 'anthropic') {
      result.set('x-api-key', apiKey);
    } else if (protocol === 'google') {
      result.set('x-goog-api-key', apiKey);
    } else {
      result.set('authorization', `Bearer ${apiKey}`);
    }
  }
  return result;
}

async function requestPage(url: URL, headers: Headers, http: ProviderHttp, protocol: Source['protocol'], models: ProviderModel[]) {
  let response;
  try {
    response = await http.get(url, headers);
    if (!response.ok) {
      throw new DiscoveryError('HTTP_ERROR', response.status);
    }
    const page = await response.json();
    const rows = protocol === 'google' || protocol === 'ollama' ? page.models : page.data;
    if (!Array.isArray(rows)) {
      throw new TypeError('Invalid model list');
    }
    for (const item of rows) {
      let id = item.id;
      let name = item.display_name ?? item.name;
      if (protocol === 'google') {
        id = item.name.replace(/^models\//, '');
        name = item.displayName;
      } else if (protocol === 'ollama') {
        id = item.model ?? item.name;
        name = item.name;
      }
      models.push(providerModel.parse({ modelId: id, name: name || id }));
    }
    return page;
  } catch (error) {
    if (error instanceof DiscoveryError) {
      throw error;
    }
    const fallback = response ? 'INVALID_MODEL_LIST' : (http.viaProxy ? 'PROXY_ERROR' : 'NETWORK_ERROR');
    const code = errorCode(error) ?? (error instanceof SyntaxError ? 'INVALID_JSON' : fallback);
    throw new DiscoveryError(code, response?.status, { cause: error });
  }
}

async function remoteModels(url: URL, protocol: Source['protocol'], apiKey: string | null, http: ProviderHttp, log?: Log) {
  url.pathname = url.pathname.replace(/\/+$/, '') + (protocol === 'ollama' ? '/api/tags' : '/models');
  const headers = requestHeaders(protocol, apiKey);
  const models: ProviderModel[] = [];
  const visited = new Set<string>();
  while (!visited.has(url.href)) {
    visited.add(url.href);
    const started = performance.now();
    const page = await requestPage(url, headers, http, protocol, models);
    log?.('models.page', { page: visited.size, count: models.length, durationMs: elapsed(started) });
    if (protocol === 'google' && page.nextPageToken) {
      url.searchParams.set('pageToken', page.nextPageToken);
    } else if (protocol === 'anthropic' && page.has_more && page.last_id) {
      url.searchParams.set('after_id', page.last_id);
    } else {
      return models;
    }
  }
  throw new DiscoveryError('INVALID_PAGINATION_CURSOR');
}

interface DiscoveryOptions {
  shouldUseProxy: boolean;
  log?: Log;
  signal?: AbortSignal;
}

export async function availableModels(source: Source, apiKey: string | null, { shouldUseProxy, log, signal }: DiscoveryOptions) {
  const started = performance.now();
  const fields = { providerId: source.id, protocol: source.protocol, host: URL.parse(source.baseUrl)?.host };
  log?.('models.started', { ...fields, action: source.id ? 'discover' : 'preview' });
  const models = new Map(source.models.map((model) => [model.modelId, model]));
  let http: ProviderHttp | undefined;
  try {
    const url = new URL(source.baseUrl);
    const timeout = AbortSignal.timeout(15_000);
    http = await createProviderHttp(url, shouldUseProxy, signal ? AbortSignal.any([signal, timeout]) : timeout);
    log?.('models.route', { viaProxy: http.viaProxy });
    const remote = await remoteModels(url, source.protocol, apiKey, http, log);
    for (const model of remote) {
      if (!models.has(model.modelId)) {
        models.set(model.modelId, model);
      }
    }
    log?.('models.completed', { ...fields, count: models.size, durationMs: elapsed(started) });
    return { models: Array.from(models, ([, model]) => model), remoteAvailable: true };
  } catch (error) {
    const result = { ...fields, count: source.models.length, durationMs: elapsed(started) };
    if (signal?.aborted) {
      log?.('models.cancelled', result);
    } else {
      log?.('models.fallback', {
        ...result,
        viaProxy: http?.viaProxy,
        status: error instanceof DiscoveryError ? error.status : undefined,
      }, error);
    }
    return { models: source.models, remoteAvailable: false };
  } finally {
    await http?.close();
  }
}
