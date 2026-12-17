import { z } from 'zod';

export const providersPath = '/api/v1/providers';
export const providerProtocol = z.enum(['openai-chat', 'openai-responses', 'anthropic', 'google', 'ollama']);
export const providerId = z.uuid();
export const iconLimit = 1024 * 1024;
export const providerIcon = z.string()
  .max(Math.ceil(iconLimit / 3) * 4 + 'data:image/svg+xml;base64,'.length)
  .regex(/^data:image\/(?:png|jpeg|webp|gif|svg\+xml);base64,[a-zA-Z0-9+/]+={0,2}$/);
export const iconResponse = z.object({ icon: providerIcon.nullable() });
const required = z.string().trim().min(1);
const url = z.url({ protocol: /^https?$/ }).refine((value) => {
  const parsed = URL.parse(value);
  return parsed !== null && !parsed.username && !parsed.password;
});
export const providerModel = z.strictObject({ modelId: required, name: required });
export type ProviderModel = z.infer<typeof providerModel>;
const models = z.array(z.strictObject({ modelId: required, name: z.string().trim().optional() }))
  .superRefine((rows, context) => {
    const seen = new Set<string>();
    for (const [index, { modelId }] of rows.entries()) {
      if (seen.has(modelId)) {
        context.addIssue({ code: 'custom', path: [index, 'modelId'], message: 'Duplicate model ID' });
      }
      seen.add(modelId);
    }
  })
  .transform((rows) => rows.map(({ modelId, name }) => ({ modelId, name: name || modelId })));

const secret = z.string().trim().regex(/^[\t\u{20}-\u{7E}]+$/u);
const fields = {
  name: required,
  protocol: providerProtocol,
  baseUrl: url.refine((value) => !(/[?#]/).test(value)),
  enabled: z.boolean().default(true),
  website: url.or(z.literal('')).default(''),
  description: z.string().trim().default(''),
  icon: providerIcon.nullable().default(null),
};
export const providerInput = z.strictObject({
  ...fields,
  apiKey: secret.nullable().optional(),
  models: models.default([]),
});
export const providerPreview = providerInput.pick({ protocol: true, baseUrl: true, apiKey: true }).extend({
  providerId: providerId.optional(),
});
export type ProviderPreview = z.infer<typeof providerPreview>;
export type ProviderInput = z.input<typeof providerInput>;
export type ProviderWrite = z.output<typeof providerInput>;
export const providerResponse = z.object({
  id: providerId,
  ...fields,
  hasApiKey: z.boolean(),
  models: z.array(providerModel),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type Provider = z.infer<typeof providerResponse>;
export const providerSummary = providerResponse.pick({
  id: true,
  name: true,
  icon: true,
  protocol: true,
  baseUrl: true,
  enabled: true,
}).extend({
  customModelCount: z.int().nonnegative(),
  inUse: z.boolean(),
});
export type ProviderSummary = z.infer<typeof providerSummary>;
export const providerEnabledInput = z.strictObject({ enabled: z.boolean() });
export const providerEnabledResponse = providerEnabledInput.extend({ id: providerId });
export const providerDeleteResponse = z.strictObject({ id: providerId });
export const providerDetail = providerResponse.extend({ apiKey: secret.nullable() });
export type ProviderDetail = z.infer<typeof providerDetail>;
export const providerModels = z.object({
  models: z.array(providerModel),
  remoteAvailable: z.boolean(),
});
