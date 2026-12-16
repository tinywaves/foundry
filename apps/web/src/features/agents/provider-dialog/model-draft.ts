import type { ProviderModel } from '@foundry/contracts';

export interface ModelDraft extends ProviderModel {
  key: string;
}

export function createModelDraft(model?: ProviderModel): ModelDraft {
  // eslint-disable-next-line n/no-unsupported-features/node-builtins -- This form runs in the browser.
  return { key: crypto.randomUUID(), modelId: model?.modelId ?? '', name: model?.name ?? '' };
}
