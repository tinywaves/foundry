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
        entryPoint: 'src/app/shadcn.css',
      },
      overrides: {
        // These selectors live in the shell stylesheets and the shadcn base layer.
        'better-tailwindcss/no-unknown-classes': ['error', {
          ignore: ['^(?:page-toolbar|page-without-toolbar|shell-footer|sidebar-preview|titlebar-toggle|shadcn)$'],
        }],
      },
    },
  },
});
