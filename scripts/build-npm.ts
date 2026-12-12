import { chmodSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pkg, stageDistribution } from './distribution';

const { output, dependencies, directories } = stageDistribution('cli');
chmodSync(path.join(output, pkg.bin.foundry), 0o755);
const manifest = {
  name: pkg.name,
  version: pkg.version,
  description: pkg.description,
  keywords: pkg.keywords,
  author: pkg.author,
  license: pkg.license,
  homepage: pkg.homepage,
  repository: pkg.repository,
  bugs: pkg.bugs,
  type: pkg.type,
  bin: pkg.bin,
  exports: { './package.json': './package.json' },
  engines: pkg.engines,
  files: [...directories, 'ASTRYX-LICENSE'],
  dependencies,
  publishConfig: { access: 'public', registry: 'https://registry.npmjs.org/' },
};
writeFileSync(path.join(output, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
