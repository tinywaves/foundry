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
    tailwindcss: {
      settings: {
        cwd: './apps/web',
        entryPoint: 'src/app/theme/shadcn.css',
      },
      overrides: {
        // The shadcn base layer scopes its defaults to this class.
        'better-tailwindcss/no-unknown-classes': ['error', {
          ignore: ['^shadcn$'],
        }],
      },
    },
  },
});
