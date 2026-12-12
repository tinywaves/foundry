import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));

export function stageDistribution(entry: 'cli' | 'desktop') {
  const output = path.join(root, 'dist', entry === 'cli' ? 'npm' : 'desktop-app');
  const dependencies: Record<string, string> = {};
  for (const app of [entry, 'server']) {
    const directory = path.join(root, 'apps', app);
    const manifest = JSON.parse(readFileSync(path.join(directory, 'package.json'), 'utf8'));
    for (const [dependency, spec] of Object.entries<string>(manifest.dependencies)) {
      if (spec.startsWith('workspace:')) {
        continue;
      }
      const range = spec.startsWith('catalog:')
        ? JSON.parse(readFileSync(
          path.join(directory, 'node_modules', dependency, 'package.json'),
          'utf8',
        )).version
        : spec;
      if (Object.hasOwn(dependencies, dependency) && dependencies[dependency] !== range) {
        throw new Error(`Conflicting versions of ${dependency}`);
      }
      dependencies[dependency] = range;
    }
  }

  const directories = [`apps/${entry}/dist`, 'apps/server/dist', 'apps/web/dist'];
  rmSync(output, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });
  for (const directory of directories) {
    cpSync(path.join(root, directory), path.join(output, directory), { recursive: true });
  }
  for (const file of ['README.md', 'LICENSE']) {
    copyFileSync(path.join(root, file), path.join(output, file));
  }
  copyFileSync(path.join(root, 'apps/web/ASTRYX-LICENSE'), path.join(output, 'ASTRYX-LICENSE'));
  return { output, dependencies, directories };
}
