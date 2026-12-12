import { defineConfig } from 'tsdown';

export function nodeBuild(name = 'index', bundledDependencies: string[] = []) {
  return defineConfig({
    entry: { [name]: 'src/index.ts' },
    format: 'esm',
    platform: 'node',
    target: 'node22',
    fixedExtension: true,
    deps: {
      alwaysBundle: [/^@foundry\//],
      neverBundle: ['electron', 'better-sqlite3'],
      onlyBundle: ['zod', ...bundledDependencies],
    },
    clean: true,
  });
}
