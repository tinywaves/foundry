import { providerModel } from '@foundry/contracts';
import type { ProviderModel, Provider } from '@foundry/contracts';

type Source = Pick<Provider, 'protocol' | 'baseUrl' | 'models'>;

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

async function remoteModels({ baseUrl, protocol }: Source, apiKey: string | null, abort?: AbortSignal) {
  const url = new URL(baseUrl);
  url.pathname = url.pathname.replace(/\/+$/, '') + (protocol === 'ollama' ? '/api/tags' : '/models');
  const headers = requestHeaders(protocol, apiKey);
  const timeout = AbortSignal.timeout(15_000);
  const signal = abort ? AbortSignal.any([abort, timeout]) : timeout;
  const models: ProviderModel[] = [];
  const visited = new Set<string>();
  while (!visited.has(url.href)) {
    visited.add(url.href);
    const response = await fetch(url, { headers, signal, redirect: 'error' });
    if (!response.ok) {
      throw new Error('Model discovery failed');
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
    if (protocol === 'google' && page.nextPageToken) {
      url.searchParams.set('pageToken', page.nextPageToken);
    } else if (protocol === 'anthropic' && page.has_more && page.last_id) {
      url.searchParams.set('after_id', page.last_id);
    } else {
      return models;
    }
  }
  throw new Error('Invalid pagination cursor');
}

export async function availableModels(source: Source, apiKey: string | null, signal?: AbortSignal) {
  const models = new Map(source.models.map((model) => [model.modelId, model]));
  try {
    const remote = await remoteModels(source, apiKey, signal);
    for (const model of remote) {
      if (!models.has(model.modelId)) {
        models.set(model.modelId, model);
      }
    }
    return { models: Array.from(models, ([, model]) => model), remoteAvailable: true };
  } catch {
    return { models: source.models, remoteAvailable: false };
  }
}
