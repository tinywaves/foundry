import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { createRequire } from 'node:module';
import { build } from 'electron-builder';
import { pkg, root, stageDistribution } from './distribution';
import { macBuildVersion } from './release-info';
import { bundleSparkle } from './sparkle';

const publicKey = process.platform === 'darwin' && process.env.FOUNDRY_SPARKLE_PUBLIC_KEY;
if (publicKey && !(/^[A-Z0-9+/]{43}=$/i).test(publicKey)) {
  throw new Error('Invalid Sparkle public key');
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
    icon: path.join(root, 'apps/desktop/assets/icon.png'),
    directories: { output: path.join(root, 'dist/installers') },
    artifactName: `Foundry-${pkg.version}-\${os}-${process.arch}.\${ext}`,
    asar: false,
    npmRebuild: false,
    mac: {
      identity: '-',
      icon: path.join(root, 'apps/desktop/assets/foundry.icns'),
      target: 'dmg',
      ...(publicKey && {
        bundleVersion: macBuildVersion(pkg.version),
        extendInfo: {
          SUPublicEDKey: publicKey,
          SUEnableAutomaticChecks: false,
          SUVerifyUpdateBeforeExtraction: true,
          SUAllowsKeyRotationBeforeExtraction: false,
        },
      }),
      category: 'public.app-category.developer-tools',
    },
    win: { target: 'nsis' },
    linux: { target: ['AppImage', 'deb'], category: 'Development' },
    afterPack({ appOutDir, packager }) {
      const name = packager.appInfo.productFilename;
      if (publicKey) {
        bundleSparkle(path.join(appOutDir, `${name}.app/Contents`));
      }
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
