import { readFile } from 'node:fs/promises';
import process from 'node:process';
import { text } from 'node:stream/consumers';
import { ApiError, createClient } from '@foundry/client';
import { providerId, providerInput } from '@foundry/contracts';
import type { Provider } from '@foundry/contracts';
import { ensureServer, serverURL } from '@foundry/runtime';
import { failure, output } from './output';

export const file = { type: 'string', required: true, description: 'Provider JSON file or - for stdin' } as const;
export const id = { type: 'positional', description: 'Provider ID' } as const;

export function parseId(value?: string) {
  const result = providerId.safeParse(value);
  if (!result.success) {
    throw new ApiError('INVALID_PROVIDER_ID', 'Expected a provider ID');
  }
  return result.data;
}

export async function readProvider(source: string, current?: Provider) {
  const raw = source === '-' ? await text(process.stdin) : await readFile(source, 'utf8');
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    throw new ApiError('INVALID_JSON', 'Expected a JSON object');
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ApiError('INVALID_PROVIDER', 'Expected a provider object');
  }
  if (current) {
    const { name, baseUrl, protocol, website, icon, description, enabled, models } = current;
    input = { name, baseUrl, protocol, website, icon, description, enabled, models, ...input };
  }
  const result = providerInput.safeParse(input);
  if (!result.success) {
    throw new ApiError('INVALID_PROVIDER', 'Invalid provider configuration');
  }
  return result.data;
}

export function providersRunner(devEntry?: URL) {
  type ProvidersClient = ReturnType<typeof createClient>['providers'];
  return async (
    args: { port?: string; json?: boolean },
    action: (client: ProvidersClient) => Promise<unknown>,
  ) => {
    let child;
    try {
      const url = serverURL(args.port);
      child = await ensureServer(url, devEntry);
      const data = await action(createClient(url).providers);
      output(data, args.json, JSON.stringify(data, null, 2));
    } catch (error) {
      failure(error, args.json, 'PROVIDERS_FAILED');
    } finally {
      if (child?.connected) {
        child.disconnect();
      }
    }
  };
}
export type RunProviders = ReturnType<typeof providersRunner>;
