import { defineConfig } from 'tsdown';
import { nodeBuild } from '../../scripts/node-build.ts';

export default defineConfig([
  {
    ...nodeBuild('main'),
    copy: ['assets/icon.png'],
  },
  {
    platform: 'node',
    target: 'node22',
    fixedExtension: true,
    deps: { neverBundle: ['electron'] },
    entry: { preload: 'src/preload.ts' },
    format: 'cjs',
  },
]);
