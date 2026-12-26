import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { createPublicKey, verify } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pkg, root } from './distribution.ts';

const { FOUNDRY_SPARKLE_PUBLIC_KEY: publicKey, FOUNDRY_SPARKLE_PRIVATE_KEY: privateKey } = process.env;
if (!publicKey || !privateKey) {
  throw new Error('Missing Sparkle signing keys');
}

const file = path.join(root, `dist/installers/Foundry-${pkg.version}-mac-${process.arch}.dmg`);
const signature = execFileSync(path.join(root, 'dist/sparkle/bin/sign_update'), ['--ed-key-file', '-', '-p', file], {
  input: privateKey.trim(),
  encoding: 'utf8',
  env: {},
}).trim();
const key = createPublicKey({
  format: 'jwk',
  key: { kty: 'OKP', crv: 'Ed25519', x: Buffer.from(publicKey, 'base64').toString('base64url') },
});
if (!verify(null, readFileSync(file), key, Buffer.from(signature, 'base64'))) {
  throw new Error('The DMG signature does not match the bundled Sparkle public key');
}
writeFileSync(`${file}.sig`, `${signature}\n`);
