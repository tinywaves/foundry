import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { createRequire } from 'node:module';
import { build } from 'electron-builder';
import { pkg, root, stageDistribution } from './distribution';

function macIcon() {
  const fallback = path.join(root, 'apps/desktop/assets/icons/mac-light.png');
  if (process.platform !== 'darwin') {
    return fallback;
  }
  const xcode = spawnSync('xcodebuild', ['-version'], { encoding: 'utf8' });
  const major = Number((/^Xcode (\d+)/).exec(xcode.stdout)?.[1]);
  return major >= 26 ? path.join(root, 'apps/desktop/assets/foundry.icon') : fallback;
}

const { output, dependencies } = stageDistribution('desktop');
const requireDesktop = createRequire(path.join(root, 'apps/desktop/package.json'));
const electronVersion = requireDesktop('electron/package.json').version;
const manifest = {
  name: 'foundry',
  productName: 'Foundry',
  version: pkg.version,
  description: pkg.description,
  author: pkg.author,
  homepage: pkg.homepage,
  license: pkg.license,
  type: 'module',
  main: 'apps/desktop/dist/main.mjs',
  dependencies,
};
writeFileSync(path.join(output, 'package.json'), JSON.stringify(manifest, null, 2));
execFileSync('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--prefix', '.'], {
  cwd: output,
  shell: process.platform === 'win32',
  stdio: 'inherit',
});

await build({
  projectDir: output,
  publish: 'never',
  config: {
    appId: 'com.tinywaves.foundry',
    electronVersion,
    icon: path.join(root, 'apps/desktop/assets/icons/icon-light.png'),
    directories: { output: path.join(root, 'dist/installers') },
    artifactName: `Foundry-${pkg.version}-\${os}-${process.arch}.\${ext}`,
    asar: false,
    npmRebuild: false,
    mac: {
      identity: '-',
      icon: macIcon(),
      target: 'dmg',
      category: 'public.app-category.developer-tools',
    },
    win: { target: 'nsis' },
    linux: { target: ['AppImage', 'deb'], category: 'Development' },
    afterPack({ appOutDir, packager }) {
      const name = packager.appInfo.productFilename;
      const executable = process.platform === 'darwin'
        ? path.join(appOutDir, `${name}.app/Contents/MacOS`, name)
        : path.join(appOutDir, process.platform === 'win32' ? `${name}.exe` : manifest.name);
      execFileSync(executable, ['-e', 'require(\'better-sqlite3\')(\':memory:\').close()'], {
        cwd: path.join(packager.getResourcesDir(appOutDir), 'app'),
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        stdio: 'inherit',
      });
    },
  },
});
