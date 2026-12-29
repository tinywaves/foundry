import {
  providerDeleteResponse,
  providerDetail,
  providerEnabledResponse,
  providerModels,
  providerResponse,
  providersPath,
  providerSummary,
} from '@foundry/contracts';
import type { ProviderInput, ProviderPreview } from '@foundry/contracts';
import type { Transport } from '../transport';

const path = (id: string) => `${providersPath}/${encodeURIComponent(id)}`;
const headers = { 'Content-Type': 'application/json' };
export function providersClient(request: Transport) {
  async function save(input: ProviderInput, id?: string, version?: number) {
    return request(id === undefined ? providersPath : path(id), providerResponse, {
      method: id === undefined ? 'POST' : 'PUT',
      headers: version === undefined ? headers : { ...headers, 'If-Unmodified-Version': String(version) },
      body: JSON.stringify(input),
    });
  }
  return {
    async list() {
      return request(providersPath, providerSummary.array());
    },
    async get(id: string) {
      return request(path(id), providerDetail);
    },
    create: (input: ProviderInput) => save(input),
    update: (id: string, input: ProviderInput, version?: number) => save(input, id, version),
    async setEnabled(id: string, isEnabled: boolean) {
      return request(`${path(id)}/enabled`, providerEnabledResponse, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ enabled: isEnabled }),
      });
    },
    async delete(id: string) {
      return request(path(id), providerDeleteResponse, { method: 'DELETE' });
    },
    async previewModels(input: ProviderPreview, signal?: AbortSignal) {
      return request(`${providersPath}/models`, providerModels, {
        method: 'POST',
        headers,
        body: JSON.stringify(input),
        signal: signal ?? AbortSignal.timeout(20_000),
      });
    },
    async models(id: string) {
      return request(`${path(id)}/models`, providerModels, { signal: AbortSignal.timeout(20_000) });
    },
  };
}
