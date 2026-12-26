import { definitions, providerProtocol, settingKey } from '@foundry/contracts';

export const manifest = {
  commands: [
    'web [--no-open]',
    'data backup [--file <path>]',
    'data inspect <file>',
    'data restore <file> --confirm',
    'providers list',
    'providers get <id>',
    'providers add --file <path|->',
    'providers edit <id> --file <path|->',
    'providers enable <id>',
    'providers disable <id>',
    'providers delete <id> --confirm',
    'providers models <id>',
    'settings list',
    'settings fonts',
    'settings get <key>',
    'settings set <key> <value>',
    'settings reset <key>',
  ],
  dataUsage: 'Pass the password via stdin. Run data inspect before data restore, which replaces all data. Recovery copies use the same password.',
  providerProtocols: providerProtocol.options,
  providerUsage: 'providers list reports inUse. Providers in use cannot be disabled or deleted.',
  settings: definitions,
  output: 'Pass --json to data, providers and settings commands. Success returns {data}. Failure returns {error: {code, message}} and exits nonzero.',
};

function valueSchema(definition: typeof definitions[keyof typeof definitions]) {
  if ('choices' in definition) {
    return { enum: definition.choices };
  }
  if ('pattern' in definition) {
    return { pattern: definition.pattern, description: definition.description };
  }
  return { minLength: 1, description: 'Use system or a family from foundry settings fonts.' };
}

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
          ...valueSchema(definitions[key]),
          default: definitions[key].defaultValue,
        },
      },
    })),
  };
}
