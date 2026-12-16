import { providerInput } from '@foundry/contracts';
import type { ProviderInput } from '@foundry/contracts';
import type { ModelDraft } from './model-draft';

export function validateProvider(fields: Omit<ProviderInput, 'models'>, drafts: ModelDraft[]) {
  const models = drafts.filter(({ modelId, name }) => modelId.trim() || name.trim());
  const input = providerInput.safeParse({
    ...fields,
    models: models.map(({ modelId, name }) => ({ modelId, name })),
  });
  const invalid = new Set<PropertyKey>();
  const modelErrors = new Set<string>();
  const issues = input.error?.issues ?? [];
  for (const issue of issues) {
    const [field, index] = issue.path;
    invalid.add(field);
    if (field === 'models' && typeof index === 'number') {
      modelErrors.add(models[index].key);
    }
  }
  return { data: input.data, invalid, modelErrors };
}
