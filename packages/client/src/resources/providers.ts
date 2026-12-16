import { iconResponse, providerDetail, providerModels, providerResponse, providersPath, providerSummary } from '@foundry/contracts';
import type { ProviderInput, ProviderPreview } from '@foundry/contracts';
import type { Transport } from '../transport';

const path = (id: string) => `${providersPath}/${encodeURIComponent(id)}`;
const headers = { 'Content-Type': 'application/json' };
export function providersClient(request: Transport) {
  async function save(input: ProviderInput, id?: string) {
    return providerResponse.parse(await request(id === undefined ? providersPath : path(id), {
      method: id === undefined ? 'POST' : 'PUT',
      headers,
      body: JSON.stringify(input),
    }));
  }
  return {
    async list() {
      return providerSummary.array().parse(await request(providersPath));
    },
    async get(id: string) {
      return providerDetail.parse(await request(path(id)));
    },
    create: (input: ProviderInput) => save(input),
    update: (id: string, input: ProviderInput) => save(input, id),
    async previewModels(input: ProviderPreview, signal?: AbortSignal) {
      return providerModels.parse(await request(`${providersPath}/models`, {
        method: 'POST',
        headers,
        body: JSON.stringify(input),
        signal: signal ?? AbortSignal.timeout(20_000),
      }));
    },
    async models(id: string) {
      return providerModels.parse(await request(`${path(id)}/models`, { signal: AbortSignal.timeout(20_000) }));
    },
    async pickIcon(title?: string) {
      return iconResponse.parse(await request(`${providersPath}/icon`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ title }),
        signal: null,
      }));
    },
  };
}
