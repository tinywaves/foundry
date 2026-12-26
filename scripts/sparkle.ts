import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { root } from './distribution';

const version = '2.11.1';
const digest = 'd1ab0b72bb04127d1bc3c530a65521a69399149c772d18937e4b5a18a73ade98';

export function bundleSparkle(contents: string) {
  const sdk = path.join(root, 'dist/sparkle');
  mkdirSync(sdk, { recursive: true });
  const archive = path.join(sdk, 'Sparkle.tar.xz');
  const url = `https://github.com/sparkle-project/Sparkle/releases/download/${version}/Sparkle-${version}.tar.xz`;
  execFileSync('curl', ['-fsSL', '--retry', '3', url, '-o', archive]);
  if (createHash('sha256').update(readFileSync(archive)).digest('hex') !== digest) {
    throw new Error('Sparkle archive checksum mismatch');
  }
  execFileSync('tar', ['-xf', archive, '-C', sdk, './Sparkle.framework', './LICENSE', './bin/sign_update']);
  const helpers = path.join(contents, 'Helpers');
  mkdirSync(helpers, { recursive: true });
  execFileSync('clang', [
    '-fobjc-arc',
    '-O2',
    '-mmacosx-version-min=13.0',
    '-F',
    sdk,
    '-framework',
    'Cocoa',
    '-framework',
    'Sparkle',
    '-Wl,-rpath,@executable_path/../Frameworks',
    path.join(root, 'apps/desktop/native/updater.m'),
    '-o',
    path.join(helpers, 'FoundryUpdater'),
  ]);
  execFileSync('ditto', [path.join(sdk, 'Sparkle.framework'), path.join(contents, 'Frameworks/Sparkle.framework')]);
  copyFileSync(path.join(sdk, 'LICENSE'), path.join(contents, 'Resources/Sparkle-LICENSE'));
}
