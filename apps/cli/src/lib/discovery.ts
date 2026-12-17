import { definitions, openTarget, providerProtocol, settingKey } from '@foundry/contracts';

export const manifest = {
  commands: [
    'web [--no-open]',
    'ping',
    ...openTarget.options.map((target) => `open ${target}`),
    'pick <file|directory|file-or-directory> [--extensions png,jpg] [--title <title>]',
    'providers list',
    'providers get <id>',
    'providers add --file <path|->',
    'providers edit <id> --file <path|->',
    'providers enable <id>',
    'providers disable <id>',
    'providers delete <id> --confirm',
    'providers models <id>',
    'server info',
    'server logs',
    'settings list',
    'settings fonts',
    'settings get <key>',
    'settings set <key> <value>',
    'settings reset <key>',
  ],
  providerProtocols: providerProtocol.options,
  settings: definitions,
  output: 'Pass --json to ping, open, pick, providers, server and settings commands. Success returns {data}. Failure returns {error: {code, message}} and exits nonzero.',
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
          ...('choices' in definitions[key]
            ? { enum: definitions[key].choices }
            : ('source' in definitions[key]
                ? {
                    minLength: 1,
                    description: 'Use system or a family from foundry settings fonts.',
                  }
                : {
                    pattern: definitions[key].pattern,
                    description: definitions[key].description,
                  })),
          default: definitions[key].defaultValue,
        },
      },
    })),
  };
}
