import { randomUUID } from 'node:crypto';
import type { Provider, ProviderPreview, ProviderSummary, ProviderWrite, ServerEvent } from '@foundry/contracts';
import { ServiceError } from '../../infra/service-error';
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

function changed() {
  return new ServiceError('PROVIDER_CHANGED', 'The provider changed. Reopen it and try again', 409);
}

function requireProvider<T>(row: T | undefined) {
  if (!row) {
    throw new ServiceError('PROVIDER_NOT_FOUND', 'Unknown provider', 404);
  }
  return row;
}

function resolveKey({ apiKey, baseUrl }: ProviderPreview, previous?: ProviderRow) {
  if (apiKey !== undefined || !previous?.apiKey) {
    return apiKey ?? null;
  }
  if (new URL(previous.baseUrl).origin !== new URL(baseUrl).origin) {
    throw new ServiceError('REENTER_CREDENTIALS', 'Replace or remove the API key for the new origin', 400);
  }
  return previous.apiKey;
}

export function createProvidersService(
  repository: ReturnType<typeof createProvidersRepository>,
  publish: (event: ServerEvent) => void,
  getReferencedProviderId: () => Promise<string | undefined>,
  isProxyEnabled: () => Promise<boolean>,
  log?: Log,
) {
  async function find(id: string) {
    log?.('providers.read', { providerId: id });
    return requireProvider(await repository.get(id));
  }
  async function requireUnused(id: string) {
    if (await getReferencedProviderId() !== id) {
      return;
    }
    // Older settings can still reference a deleted provider. Preserve its 404.
    await find(id);
    throw new ServiceError('PROVIDER_IN_USE', 'This provider is in use.', 409);
  }
  async function save(input: ProviderWrite, previous?: ProviderRow) {
    if (previous?.enabled && !input.enabled) {
      await requireUnused(previous.id);
    }
    if (input.icon) {
      validateIcon(input.icon);
    }
    const id = previous?.id ?? randomUUID();
    const fields = { ...input, apiKey: resolveKey(input, previous) };
    const row = previous
      ? await repository.update(id, fields, previous.updatedAt)
      : await repository.insert({ ...fields, id });
    if (!row) {
      throw changed();
    }
    log?.('providers.changed', { providerId: id, action: previous ? 'update' : 'create' });
    publish({ type: 'providers.changed', id });
    return describe(row);
  }
  // Reuse only the latest picker result for validation. Explicit discovery always refreshes it.
  let generation = 0;
  let recent: { id: string; updatedAt: number; expiresAt: number; shouldUseProxy: boolean; ids: Set<string> } | undefined;
  async function discover(row: ProviderRow) {
    const started = generation;
    const shouldUseProxy = await isProxyEnabled();
    const result = await availableModels(row, row.apiKey, { shouldUseProxy, log });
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
    const row = await repository.get(id);
    if (!row?.enabled) {
      return false;
    }
    if (row.models.some((model) => model.modelId === modelId)) {
      return true;
    }
    if (recent?.id === id && recent.updatedAt === row.updatedAt && recent.expiresAt > Date.now()
      && recent.shouldUseProxy === await isProxyEnabled() && recent.ids.has(modelId)) {
      log?.('models.cache.hit', { providerId: id });
      return true;
    }
    log?.('models.cache.miss', { providerId: id });
    const { models } = await discover(row);
    const current = await repository.get(id);
    return Boolean(current?.enabled && current.updatedAt === row.updatedAt
      && models.some((model) => model.modelId === modelId));
  }
  return {
    async list(): Promise<ProviderSummary[]> {
      const [referencedId, rows] = await Promise.all([getReferencedProviderId(), repository.list()]);
      return rows.map((row) => ({ ...row, inUse: row.id === referencedId }));
    },
    async get(id: string) {
      const row = await find(id);
      return { ...describe(row), apiKey: row.apiKey };
    },
    create: (input: ProviderWrite) => save(input),
    async update(id: string, input: ProviderWrite, expected?: number) {
      const previous = await find(id);
      if (expected !== undefined && previous.updatedAt !== expected) {
        throw changed();
      }
      return save(input, previous);
    },
    async setEnabled(id: string, isEnabled: boolean) {
      if (!isEnabled) {
        await requireUnused(id);
      }
      if (await repository.setEnabled(id, isEnabled)) {
        log?.('providers.changed', { providerId: id, action: 'toggle' });
        publish({ type: 'providers.changed', id });
      } else {
        // A skipped write is a no-op only if the provider still exists.
        await find(id);
        log?.('providers.unchanged', { providerId: id, action: 'toggle' });
      }
      return { id, enabled: isEnabled };
    },
    async delete(id: string) {
      await requireUnused(id);
      const removed = requireProvider(await repository.remove(id));
      log?.('providers.changed', { providerId: id, action: 'delete' });
      publish({ type: 'providers.changed', id });
      return removed;
    },
    async previewModels(input: ProviderPreview, signal?: AbortSignal) {
      const previous = input.providerId ? await find(input.providerId) : undefined;
      const apiKey = resolveKey(input, previous);
      const source = { id: input.providerId, protocol: input.protocol, baseUrl: input.baseUrl, models: [] };
      return availableModels(source, apiKey, { shouldUseProxy: await isProxyEnabled(), log, signal });
    },
    async models(id: string) {
      const row = await find(id);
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
