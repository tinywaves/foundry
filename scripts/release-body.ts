import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import process from 'node:process';
import { releaseInfo } from './release-info.ts';

const tag = process.argv[2];
const { base, channel, notes, version } = releaseInfo(tag);
const { homepage, name } = JSON.parse(readFileSync('package.json', 'utf8'));
const tags = execFileSync(
  'git',
  ['tag', '--merged', 'HEAD^', '--sort=-version:refname'],
  { encoding: 'utf8' },
).split('\n');
const stable = tags.find((candidate) => (/^v\d+\.\d+\.\d+$/).test(candidate));
const previous = channel === 'latest'
  ? stable
  : tags.find((candidate) => candidate.startsWith(`v${base}-${channel}.`)) ?? stable;
const range = previous ? `${previous}...${tag}` : tag;
const changelog = previous ? `${homepage}/compare/${range}` : `${homepage}/commits/${tag}`;
const assets = [
  ['macOS', 'Apple Silicon', 'mac-arm64.dmg'],
  ['macOS', 'Intel', 'mac-x64.dmg'],
  ['Windows', 'x64', 'win-x64.exe'],
  ['Linux', 'x64', 'linux-x64.AppImage'],
  ['Linux', 'x64', 'linux-x64.deb'],
];
const download = `${homepage}/releases/download/${tag}`;
const rows = assets.map(([platform, arch, suffix]) => {
  const file = `Foundry-${version}-${suffix}`;
  if (statSync(`assets/${file}`).size === 0) {
    throw new Error(`Empty installer: ${file}`);
  }
  return `| ${platform} | ${arch} | [${file}](${download}/${file}) |`;
});
console.log(`${readFileSync(notes, 'utf8').trim()}

## Installation

### Desktop

| Platform | Architecture | Download |
| --- | --- | --- |
${rows.join('\n')}

[SHA256 checksums](${download}/SHA256SUMS)

**macOS** builds are ad hoc signed and lack Apple notarization. If macOS cannot verify the developer, check the DMG checksum above and follow the [first launch instructions](${homepage}/blob/${tag}/README.md#desktop-code-signing).

### CLI

\`\`\`sh
npm install -g ${name}@${version}
\`\`\`

---

**Full Changelog**: [${range}](${changelog})

**Resources** · [Documentation](${homepage}/tree/${tag}#readme) · [npm](https://www.npmjs.com/package/${name}/v/${version}) · [Report an Issue](${homepage}/issues)`);
