import { randomUUID } from 'node:crypto';
import type { Provider, ProviderPreview, ProviderWrite, ServerEvent } from '@foundry/contracts';
import { ServiceError } from '../../infra/service-error';
import type { FilePicker } from '../file-picker';
import { credentialStore } from './credentials';
import { pickIcon, validateIcon } from './icon';
import { availableModels } from './models';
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
  pick: FilePicker,
  publish: (event: ServerEvent) => void,
) {
  const vault = credentialStore(keyFile);
  function find(id: string) {
    return requireProvider(repository.get(id));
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
    if (input.icon) {
      validateIcon(input.icon);
    }
    const id = previous?.id ?? randomUUID();
    const fields = { ...input, apiKey: vault.seal(id, resolveKey(input, previous)) };
    const row = previous
      ? repository.update(id, fields)
      : repository.insert({ ...fields, id });
    publish({ type: 'providers.changed', id });
    return describe(row);
  }
  return {
    list: () => repository.list(),
    get(id: string) {
      const row = find(id);
      return { ...describe(row), apiKey: vault.read(row) };
    },
    create: (input: ProviderWrite) => save(input),
    update: (id: string, input: ProviderWrite) => save(input, find(id)),
    setEnabled(id: string, isEnabled: boolean) {
      if (repository.setEnabled(id, isEnabled)) {
        publish({ type: 'providers.changed', id });
      } else {
        // A skipped write is a no-op only if the provider still exists.
        find(id);
      }
      return { id, enabled: isEnabled };
    },
    delete(id: string) {
      const removed = requireProvider(repository.remove(id));
      publish({ type: 'providers.changed', id });
      return removed;
    },
    pickIcon: (title?: string) => pickIcon(pick, title),
    previewModels(input: ProviderPreview, signal?: AbortSignal) {
      const previous = input.providerId ? find(input.providerId) : undefined;
      const apiKey = resolveKey(input, previous);
      return availableModels({ protocol: input.protocol, baseUrl: input.baseUrl, models: [] }, apiKey, signal);
    },
    models(id: string) {
      const row = find(id);
      if (!row.enabled) {
        throw new ServiceError('PROVIDER_DISABLED', 'Provider is disabled', 409);
      }
      return availableModels(row, vault.read(row));
    },
  };
}
