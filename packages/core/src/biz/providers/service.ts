import { randomUUID } from 'node:crypto';
import type { Provider, ProviderPreview, ProviderSummary, ProviderWrite, ServerEvent } from '@foundry/contracts';
import { ServiceError } from '../../infra/service-error';
import { credentialStore } from './credentials';
import { validateIcon } from './icon';
import { availableModels } from './models';
import type { Log } from '@foundry/logging';
import type { createProvidersRepository, ProviderRow } from './repository';

function describe(row: ProviderRow): Provider {
  const { id, name, protocol, baseUrl, website, description, icon, enabled, models, createdAt, updatedAt } = row;
  return {
    id,
    name,
    protocol,
    baseUrl,
    website,
    description,
    icon,
    enabled,
    models,
    createdAt,
    updatedAt,
    hasApiKey: Boolean(row.apiKey),
  };
}

function requireProvider<T>(row: T | undefined) {
  if (!row) {
    throw new ServiceError('PROVIDER_NOT_FOUND', 'Unknown provider', 404);
  }
  return row;
}

export function createProvidersService(
  repository: ReturnType<typeof createProvidersRepository>,
  keyFile: string,
  publish: (event: ServerEvent) => void,
  getReferencedProviderId: () => string | undefined,
  isProxyEnabled: () => boolean,
  log?: Log,
) {
  const vault = credentialStore(keyFile, log);
  function find(id: string) {
    log?.('providers.read', { providerId: id });
    return requireProvider(repository.get(id));
  }
  function requireUnused(id: string) {
    if (getReferencedProviderId() !== id) {
      return;
    }
    // Older settings can still reference a deleted provider. Preserve its 404.
    find(id);
    throw new ServiceError('PROVIDER_IN_USE', 'This provider is in use.', 409);
  }
  function resolveKey({ apiKey, baseUrl }: ProviderPreview, previous?: ProviderRow) {
    if (apiKey !== undefined || !previous?.apiKey) {
      return apiKey ?? null;
    }
    if (new URL(previous.baseUrl).origin !== new URL(baseUrl).origin) {
      throw new ServiceError('REENTER_CREDENTIALS', 'Replace or remove the API key for the new origin', 400);
    }
    return vault.read(previous);
  }
  function save(input: ProviderWrite, previous?: ProviderRow) {
    if (previous?.enabled && !input.enabled) {
      requireUnused(previous.id);
    }
    if (input.icon) {
      validateIcon(input.icon);
    }
    const id = previous?.id ?? randomUUID();
    const fields = { ...input, apiKey: vault.seal(id, resolveKey(input, previous)) };
    const row = previous
      ? repository.update(id, fields)
      : repository.insert({ ...fields, id });
    log?.('providers.changed', { providerId: id, action: previous ? 'update' : 'create' });
    publish({ type: 'providers.changed', id });
    return describe(row);
  }
  // Reuse only the latest picker result for validation. Explicit discovery always refreshes it.
  let generation = 0;
  let recent: { id: string; updatedAt: number; expiresAt: number; shouldUseProxy: boolean; ids: Set<string> } | undefined;
  async function discover(row: ProviderRow) {
    const started = generation;
    const shouldUseProxy = isProxyEnabled();
    const result = await availableModels(row, vault.read(row), { shouldUseProxy, log });
    if (started !== generation) {
      return { models: [], remoteAvailable: false };
    }
    recent = {
      id: row.id,
      shouldUseProxy,
      updatedAt: row.updatedAt,
      expiresAt: Date.now() + 60_000,
      ids: new Set(result.models.map(({ modelId }) => modelId)),
    };
    return result;
  }
  async function hasModel(id: string, modelId: string) {
    const row = repository.get(id);
    if (!row?.enabled) {
      return false;
    }
    if (row.models.some((model) => model.modelId === modelId)) {
      return true;
    }
    if (recent?.id === id && recent.updatedAt === row.updatedAt && recent.expiresAt > Date.now()
      && recent.shouldUseProxy === isProxyEnabled() && recent.ids.has(modelId)) {
      log?.('models.cache.hit', { providerId: id });
      return true;
    }
    log?.('models.cache.miss', { providerId: id });
    const { models } = await discover(row);
    const current = repository.get(id);
    return Boolean(current?.enabled && current.updatedAt === row.updatedAt
      && models.some((model) => model.modelId === modelId));
  }
  return {
    list(): ProviderSummary[] {
      const referencedId = getReferencedProviderId();
      return repository.list().map((row) => ({ ...row, inUse: row.id === referencedId }));
    },
    get(id: string) {
      const row = find(id);
      return { ...describe(row), apiKey: vault.read(row) };
    },
    create: (input: ProviderWrite) => save(input),
    update: (id: string, input: ProviderWrite) => save(input, find(id)),
    setEnabled(id: string, isEnabled: boolean) {
      if (!isEnabled) {
        requireUnused(id);
      }
      if (repository.setEnabled(id, isEnabled)) {
        log?.('providers.changed', { providerId: id, action: 'toggle' });
        publish({ type: 'providers.changed', id });
      } else {
        // A skipped write is a no-op only if the provider still exists.
        find(id);
        log?.('providers.unchanged', { providerId: id, action: 'toggle' });
      }
      return { id, enabled: isEnabled };
    },
    delete(id: string) {
      requireUnused(id);
      const removed = requireProvider(repository.remove(id));
      log?.('providers.changed', { providerId: id, action: 'delete' });
      publish({ type: 'providers.changed', id });
      return removed;
    },
    previewModels(input: ProviderPreview, signal?: AbortSignal) {
      const previous = input.providerId ? find(input.providerId) : undefined;
      const apiKey = resolveKey(input, previous);
      const source = { id: input.providerId, protocol: input.protocol, baseUrl: input.baseUrl, models: [] };
      return availableModels(source, apiKey, { shouldUseProxy: isProxyEnabled(), log, signal });
    },
    models(id: string) {
      const row = find(id);
      if (!row.enabled) {
        throw new ServiceError('PROVIDER_DISABLED', 'Provider is disabled', 409);
      }
      return discover(row);
    },
    resetModelCache() {
      generation++;
      recent = undefined;
    },
    hasModel,
  };
}
