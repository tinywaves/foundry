import { defineConfig } from '@dhzh/eslint-config';

export default defineConfig({
  ignorePatterns: ['legacy-impl/**', '**/dist/**'],
  customLinterConfigs: [
    {
      files: ['apps/*/package.json', 'packages/*/package.json'],
      rules: {
        'package-json/require-packageManager': 'off',
      },
    },
    {
      files: ['scripts/dev.ts', 'scripts/web.ts', 'scripts/desktop.ts'],
      rules: {
        'n/no-process-exit': 'off',
        'unicorn/no-process-exit': 'off',
      },
    },
  ],
  configs: {
    react: {
      language: 'typescript',
    },
  },
});
