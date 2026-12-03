import { Buffer } from 'node:buffer';
import process from 'node:process';
import { existsSync } from 'node:fs';
import { lstat, mkdir, mkdtemp, readFile, readlink, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, it, onTestFinished, vi } from 'vitest';
import type { DataImportResult } from '@dhzh/foundry-shared';

import { AgentsService } from '../src/features/agents/service';
import { InstructionsService } from '../src/features/instructions/service';
import { SkillsService } from '../src/features/skills/service';
import { DataExportService } from '../src/features/data-export/service';
import { DataImportService } from '../src/features/data-import/service';
import { createApiApp } from '../src/server/api';
import { openFoundryStorage } from '../src/storage';
import * as storageFiles from '../src/storage/files';
import { AgentSkillLinks } from '../src/agents/skill-links';
import { readExportFiles } from '../src/features/data-export/repository';
import { createFoundryArchive } from '../src/lib/backup/archive';
import { encryptExportFile } from '../src/lib/backup/crypto';
import { backupChecksum } from '../src/lib/backup/snapshot';
import type { BackupEntry } from '../src/lib/backup/snapshot';

async function setup() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'foundry-backup-files-'));
  const sourceHome = path.join(directory, 'source');
  const targetHome = path.join(directory, 'target');
  const source = openFoundryStorage(path.join(sourceHome, '.foundry'), sourceHome);
  const target = openFoundryStorage(path.join(targetHome, '.foundry'), targetHome);
  onTestFinished(async () => {
    source.close();
    target.close();
    await rm(directory, { recursive: true, force: true });
  });
  const instructions = new InstructionsService(source);
  const instruction = instructions.create({ name: 'Imported', content: '# Imported instruction\n' });
  const instructionFile = path.join(source.path, 'instructions', `${instruction.id}.md`);
  const instructionMarkdown = await readFile(instructionFile, 'utf8');
  await writeFile(instructionFile, instructionMarkdown.replace('name: Imported', 'name: Imported\nextra: preserved'));
  const agents = new AgentsService(source, instructions, sourceHome);
  agents.updateInstructions('chatgpt', [instruction.id]);
  agents.setEnabled('chatgpt', true);
  const skills = new SkillsService(source);
  skills.create({ name: 'first', description: 'First skill' });
  skills.create({ name: 'second', description: 'Second skill' });
  skills.setAssignment('first', 'chatgpt', true);
  skills.setAssignment('second', 'claude-code', true);
  const skillFile = path.join(source.path, 'skills', 'first', 'SKILL.md');
  await writeFile(skillFile, '---\nname: first\ndescription: First skill\nmetadata:\n  preserved: true\n---\n\n# Exact body\r\n');
  await mkdir(path.join(source.path, 'skills', 'first', 'empty'), { recursive: true });
  const binary = Buffer.alloc(2 * 1024 * 1024 + 1, 0x82);
  await writeFile(path.join(source.path, 'skills', 'first', 'image.bin'), binary);
  const exported = await new DataExportService(source).createExport('backup-password');
  const backup = path.join(directory, 'backup.foundry-backup');
  await writeFile(backup, exported.contents);

  const targetInstructions = new InstructionsService(target);
  const old = targetInstructions.create({ name: 'Old', content: '# Old instruction' });
  const targetAgents = new AgentsService(target, targetInstructions, targetHome);
  targetAgents.updateInstructions('chatgpt', [old.id]);
  targetAgents.setEnabled('chatgpt', true);
  const agentFile = path.join(targetHome, '.codex', 'AGENTS.md');
  await writeFile(agentFile, `User text before\n${await readFile(agentFile, 'utf8')}\nUser text after\n`);
  const targetSkills = new SkillsService(target);
  targetSkills.create({ name: 'old', description: 'Removed source; existing link must stay until Apply' });
  targetSkills.setAssignment('old', 'chatgpt', true);
  targetSkills.create({ name: 'first', description: 'Existing source' });
  targetSkills.setAssignment('first', 'chatgpt', true);
  const oldLink = path.join(targetHome, '.agents', 'skills', 'old');
  const firstLink = path.join(targetHome, '.agents', 'skills', 'first');
  const beforeDocument = await readFile(agentFile, 'utf8');
  const beforeLink = await lstat(firstLink);
  const service = new DataImportService(target);
  const app = createApiApp(target, { dataImportService: service });
  const importBackup = async (): Promise<DataImportResult> => {
    const response = await app.request('/api/data-import', {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream', 'x-foundry-passphrase': 'backup-password' },
      body: exported.contents,
    });
    expect(response.status).toBe(200);
    return response.json() as Promise<DataImportResult>;
  };
  const complete = (result: DataImportResult, shouldApply: boolean) => app.request('/api/data-import/agents', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ agentRevision: result.agentRevision, apply: shouldApply }),
  });
  return { directory, source, target, targetHome, instructionFile, skillFile, agentFile, beforeDocument, beforeLink, oldLink, firstLink, binary, service, backup, importBackup, complete };
}

it('restores raw files, binary resources and empty folders without writing external Agent files or links; declining clears only saved configuration', async () => {
  const context = await setup();
  const { source, target, importBackup, complete, agentFile, beforeDocument, oldLink, firstLink, beforeLink } = context;
  const imported = await importBackup();
  expect(await readFile(agentFile, 'utf8')).toBe(beforeDocument);
  const importedLink = await lstat(firstLink);
  expect(importedLink.ino).toBe(beforeLink.ino);
  expect(await readlink(oldLink)).toBe(path.join(target.path, 'skills', 'old'));
  expect(existsSync(path.join(target.path, 'skills', 'old'))).toBe(false);
  expect(await readFile(path.join(target.path, 'skills', 'first', 'SKILL.md'))).toEqual(await readFile(context.skillFile));
  const importedInstructionFile = path.join(target.path, 'instructions', path.basename(context.instructionFile));
  expect(await readFile(importedInstructionFile)).toEqual(await readFile(context.instructionFile));
  expect(await readFile(path.join(target.path, 'skills', 'first', 'image.bin'))).toEqual(context.binary);
  const emptyFolder = await lstat(path.join(target.path, 'skills', 'first', 'empty'));
  expect(emptyFolder.isDirectory()).toBe(true);
  expect(target.all('agents')).toEqual(source.all('agents'));
  const completion = await complete(imported, false);
  expect(completion.status).toBe(200);
  for (const record of target.all('agents')) {
    expect(record.instructions).toMatchObject({ instructionIds: [], enabled: false });
    expect(record.skills?.skillNames).toEqual([]);
  }
  expect(await readFile(agentFile, 'utf8')).toBe(beforeDocument);
  const retainedLink = await lstat(firstLink);
  expect(retainedLink.ino).toBe(beforeLink.ino);
  const retainedOldLink = await lstat(oldLink);
  expect(retainedOldLink.isSymbolicLink()).toBe(true);
  expect(new SkillsService(target).assignments().skills.every(({ agentIds }) => agentIds.length === 0)).toBe(true);
  if (process.platform === 'win32') {
    return;
  }
  const binaryFile = await lstat(path.join(target.path, 'skills', 'first', 'image.bin'));
  expect(binaryFile.mode & 0o777).toBe(0o600);
  expect(emptyFolder.mode & 0o777).toBe(0o700);
});

it('applies imported configuration only after confirmation, preflights conflicts, and rebuilds links for the destination home', async () => {
  const { target, targetHome, importBackup, complete, agentFile, beforeDocument, oldLink, firstLink } = await setup();
  const unrelated = path.join(targetHome, '.claude', 'skills', 'unrelated');
  const occupied = path.join(targetHome, '.claude', 'skills', 'second');
  await mkdir(occupied, { recursive: true });
  await writeFile(unrelated, 'Keep user file');
  const imported = await importBackup();
  const failed = await complete(imported, true);
  expect(failed.status).toBe(500);
  expect(await failed.json()).toMatchObject({ error: { code: 'AGENT_APPLY_FAILED' } });
  expect(await readFile(agentFile, 'utf8')).toBe(beforeDocument);
  const retainedOldLink = await lstat(oldLink);
  expect(retainedOldLink.isSymbolicLink()).toBe(true);
  await rm(occupied, { recursive: true });
  const completion = await complete(imported, true);
  expect(completion.status).toBe(200);
  const document = await readFile(agentFile, 'utf8');
  expect(document).toContain('# Imported instruction');
  expect(document).not.toContain('# Old instruction');
  expect(document).toContain('User text before');
  expect(document).toContain('User text after');
  expect(document.match(/<!-- foundry:instructions:start -->/gu)).toHaveLength(1);
  expect(await readlink(firstLink)).toBe(path.join(target.path, 'skills', 'first'));
  expect(await readlink(occupied)).toBe(path.join(target.path, 'skills', 'second'));
  await expect(lstat(oldLink)).rejects.toMatchObject({ code: 'ENOENT' });
  expect(await readFile(unrelated, 'utf8')).toBe('Keep user file');
});

it('rejects a stale confirmation without clearing a later import or applying external configuration', async () => {
  const { source, target, importBackup, complete, agentFile, beforeDocument } = await setup();
  const imported = await importBackup();
  target.transaction(() => {
    const record = target.get('agents', 'chatgpt')!;
    target.put('agents', { ...record, instructions: { ...record.instructions, enabled: false } });
  });
  for (const shouldApply of [true, false]) {
    const completion = await complete(imported, shouldApply);
    expect(completion.status).toBe(409);
  }
  expect(target.get('agents', 'chatgpt')?.instructions.instructionIds).toEqual(source.get('agents', 'chatgpt')?.instructions.instructionIds);
  expect(await readFile(agentFile, 'utf8')).toBe(beforeDocument);
});

it('replays an interrupted raw-file replacement including binary data and preserves external state', async () => {
  const { target, importBackup, agentFile, beforeDocument, binary } = await setup();
  const actualWrite = storageFiles.writeBytesAtomic;
  let hasFailed = false;
  const spy = vi.spyOn(storageFiles, 'writeBytesAtomic').mockImplementation((filename, bytes) => {
    if (!hasFailed && filename.endsWith('image.bin')) {
      hasFailed = true;
      throw new Error('Interrupted binary write');
    }
    actualWrite(filename, bytes);
  });
  try {
    await importBackup();
  } finally {
    spy.mockRestore();
  }
  expect(hasFailed).toBe(true);
  expect(await readFile(path.join(target.path, 'skills', 'first', 'image.bin'))).toEqual(binary);
  expect(existsSync(path.join(target.path, '.transaction.json'))).toBe(false);
  expect(await readFile(agentFile, 'utf8')).toBe(beforeDocument);
});

it('recovers interrupted Apply without duplicating managed blocks or losing assignments', async () => {
  const { target, importBackup, complete, agentFile, firstLink } = await setup();
  const imported = await importBackup();
  // eslint-disable-next-line @typescript-eslint/unbound-method -- Called with the original receiver via .call below.
  const originalApply = AgentSkillLinks.prototype.apply;
  let wasInterrupted = false;
  const spy = vi.spyOn(AgentSkillLinks.prototype, 'apply').mockImplementation(function (this: AgentSkillLinks, change) {
    if (!wasInterrupted) {
      wasInterrupted = true;
      throw new Error('Interrupted after writing instruction documents');
    }
    originalApply.call(this, change);
  });
  try {
    const completion = await complete(imported, true);
    expect(completion.status).toBe(200);
  } finally {
    spy.mockRestore();
  }
  expect(wasInterrupted).toBe(true);
  const document = await readFile(agentFile, 'utf8');
  expect(document).toContain('# Imported instruction');
  expect(document.match(/<!-- foundry:instructions:start -->/gu)).toHaveLength(1);
  expect(await readlink(firstLink)).toBe(path.join(target.path, 'skills', 'first'));
  expect(target.get('agents', 'chatgpt')?.skills?.skillNames).toEqual(['first']);
  expect(existsSync(path.join(target.path, '.transaction.json'))).toBe(false);
});

it('rejects source symlinks instead of exporting a backup with missing resources', async () => {
  const { source, directory } = await setup();
  const outside = path.join(directory, 'outside');
  await writeFile(outside, 'Outside resource');
  await symlink(outside, path.join(source.path, 'skills', 'first', 'linked'));
  await expect(new DataExportService(source).createExport('password')).rejects.toThrow('supported local files');
});

it('rejects invalid version-4 paths, manifest entries, frontmatter and assignment references before replacing local files', async () => {
  const { directory, source, target, service, agentFile, beforeDocument } = await setup();
  const original = readExportFiles(source);
  const previousSettings = target.readSettings();
  const previousAgents = target.all('agents');
  const changes: Array<(entries: BackupEntry[]) => void> = [
    (entries) => {
      entries.push({ path: 'skills/first/../escaped', contents: Buffer.from('invalid') });
    },
    (entries) => {
      entries.push({ path: 'skills/first/image.bin', contents: Buffer.from('duplicate') });
    },
    (entries) => {
      entries.find((entry) => entry.path === 'skills/first/SKILL.md')!.contents = Buffer.from('---\nname: different\ndescription: invalid\n---\n');
    },
    (entries) => {
      const entry = entries.find((entry) => entry.path === 'agents/chatgpt.json')!;
      const agent = JSON.parse(entry.contents!.toString());
      agent.skills.skillNames = ['missing'];
      entry.contents = Buffer.from(JSON.stringify(agent));
    },
    (entries) => {
      entries.splice(entries.findIndex((entry) => entry.path === 'settings.json'), 1);
    },
    (entries) => {
      entries.splice(entries.findIndex((entry) => entry.path === 'skills/first/'), 1);
    },
  ];
  for (const [index, change] of changes.entries()) {
    const entries = original.map((entry) => ({ ...entry }));
    change(entries);
    const archiveFiles: Array<{ entryPath: string; filePath?: string }> = [];
    for (const [entryIndex, entry] of entries.entries()) {
      if (entry.contents === null) {
        archiveFiles.push({ entryPath: entry.path });
      } else {
        const filePath = path.join(directory, `invalid-file-${entryIndex}`);
        await writeFile(filePath, entry.contents);
        // yazl rejects traversal itself, so use an allowed-looking but unsupported entry for this fixture.
        archiveFiles.push({ entryPath: entry.path.includes('../') ? 'unexpected.json' : entry.path, filePath });
      }
    }
    const manifest = {
      format: 'foundry.data',
      archiveVersion: 4,
      files: entries.filter((entry) => entry.contents !== null).map((entry) => ({ path: entry.path, bytes: entry.contents!.byteLength, sha256: backupChecksum(entry.contents!) })),
      directories: entries.filter((entry) => entry.contents === null).map((entry) => entry.path),
    };
    const manifestPath = path.join(directory, 'invalid-manifest.json');
    await writeFile(manifestPath, JSON.stringify(manifest));
    const zip = path.join(directory, `invalid-${index}.zip`);
    const encrypted = path.join(directory, `invalid-${index}.foundry-backup`);
    await createFoundryArchive([{ entryPath: 'manifest.json', filePath: manifestPath }, ...archiveFiles], zip);
    await encryptExportFile(zip, encrypted, 'password');
    await expect(service.importData(encrypted, 'password')).rejects.toMatchObject({ code: 'INVALID_BACKUP' });
    expect(target.readSettings()).toEqual(previousSettings);
    expect(target.all('agents')).toEqual(previousAgents);
    expect(await readFile(agentFile, 'utf8')).toBe(beforeDocument);
  }
});
