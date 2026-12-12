import { definitions, settingKey } from '@foundry/contracts';

export const manifest = {
  commands: [
    'web [--no-open]',
    'ping',
    'settings list',
    'settings get <key>',
    'settings set <key> <value>',
    'settings reset <key>',
  ],
  settings: definitions,
  output: 'Pass --json to ping and settings commands. Success returns {data}. Failure returns {error: {code, message}} and exits nonzero.',
};

export function settingSchema() {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Foundry setting change',
    oneOf: settingKey.options.map((key) => ({
      type: 'object',
      additionalProperties: false,
      required: ['key', 'value'],
      properties: {
        key: { const: key },
        value: {
          type: 'string',
          enum: definitions[key].choices,
          default: definitions[key].defaultValue,
        },
      },
    })),
  };
}
