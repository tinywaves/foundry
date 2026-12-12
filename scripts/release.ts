import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { versionBump } from 'bumpp';
import { isNewerVersion, releaseInfo } from './release-info';

function git(...args: string[]) {
  return execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
}

if (!existsSync('releases')) {
  throw new Error('Prepare releases/vX.Y.Z.md before releasing.');
}
const tags = new Set(git('tag', '--list').split('\n'));
const drafts = readdirSync('releases')
  .filter((file) => file.endsWith('.md'))
  .map((file) => file.slice(0, -3))
  .filter((tag) => !tags.has(tag));
const tag = process.argv[2] ?? (drafts.length === 1 ? drafts[0] : undefined);
if (!tag || !drafts.includes(tag) || process.argv.length > 3) {
  throw new Error('Select one unpublished note with pnpm release vX.Y.Z');
}
const { notes, version } = releaseInfo(tag);
if (!readFileSync(notes, 'utf8').trim()) {
  throw new Error(`Empty release notes: ${notes}`);
}
const current = JSON.parse(readFileSync('package.json', 'utf8')).version;
if (!isNewerVersion(version, current)) {
  throw new Error(`Expected a version newer than ${current}.`);
}
if (git('branch', '--show-current') !== 'main') {
  throw new Error('Release from main.');
}
if (git('status', '--porcelain', '--untracked-files=all', '--', '.', `:(exclude)${notes}`)) {
  throw new Error(`Commit other changes before releasing ${notes}.`);
}

console.log(`Release ${notes} and push main and ${tag} to origin.`);
await versionBump({
  release: version,
  files: ['package.json'],
  confirm: true,
  commit: 'chore: release {tag}',
  tag: 'v{version}',
  push: false,
  execute(operation) {
    git('add', '--', notes);
    operation.update({ updatedFiles: [...operation.state.updatedFiles, notes] });
  },
});
execFileSync(
  'git',
  ['push', '--atomic', 'origin', 'HEAD:refs/heads/main', `refs/tags/${tag}`],
  { stdio: 'inherit' },
);
