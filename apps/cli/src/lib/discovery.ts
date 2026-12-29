import {
  cloudflareD1Name,
  definitions,
  sourceAdapters,
  providerProtocol,
  settingKey,
} from '@foundry/contracts';

export const manifest = {
  commands: [
    'web [--no-open]',
    'data source list',
    'data source get <id>',
    'data source d1-databases --file <path|->',
    'data source add --file <path|->',
    'data source edit <id> --file <path|->',
    'data source test <id>',
    'data source test --file <path|->',
    'data source switch <id>',
    'data source remove <id> --confirm',
    'data source repair --confirm',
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
  sourceAdapters,
  sourceUsage: `Use d1-databases with {accountId,apiToken} to look up ${cloudflareD1Name} IDs and names without saving credentials. Test a saved source by ID, including local for Local SQLite. Use test --file with the same {name,from,config} as add to check a remote connection without saving or initializing it. Edit Local SQLite by name only. Edit a remote connection with {name,accountId?,databaseId?,apiToken?}. Omitted fields keep their saved values. Edits preserve the source ID, even when you change the account or database. Saved API tokens are plain text in config.json. Only data source get includes the saved API token in its output. Switch by ID without copying data.`,
  confirmation: 'Use a single standalone --confirm flag to authorize a destructive command. Omit it to decline.',
  dataUsage: 'Pass the password via stdin. Run data inspect before data restore, which replaces all data. Recovery copies use the same password.',
  providerProtocols: providerProtocol.options,
  providerUsage: 'The active database stores API keys in plain text. Run providers list to check inUse. Providers in use cannot be disabled or deleted.',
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
