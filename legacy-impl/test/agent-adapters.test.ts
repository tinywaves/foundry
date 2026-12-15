import { existsSync } from 'node:fs';
import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readlink,
  rm,
  symlink,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runCommand } from 'citty';
import { expect, it, vi } from 'vitest';
import type { Agent } from '@dhzh/foundry-shared';

import { AgentRegistry, agentRegistry } from '../src/agents/registry';
import { createFoundryCommand } from '../src/cli/main';
import { parseImportData } from '../src/features/data-import/contracts';
import { readExportFiles } from '../src/features/data-export/repository';
import { parseImportFiles } from '../src/features/data-import/files';
import { OpenPathService } from '../src/features/open-path/service';
import { createApiApp } from '../src/server/api';
import { openFoundryStorage } from '../src/storage/index';

// A registration is the only change needed to connect another agent to consumers.
vi.mock('../src/agents/adapters', async (importOriginal) => {
  const original = await importOriginal<typeof import('../src/agents/adapters')>();
  return {
    agentAdapters: [
      ...original.agentAdapters,
      {
        id: 'test-agent',
        name: 'Test Agent',
        icon: { name: 'openai' },
        capabilities: {
          instructions: { file: ['.test-agent', 'RULES.md'] },
          skills: { directory: ['.test-agent', 'skills'] },
        },
      },
    ],
  };
});

it('connects a registered agent to CLI, API, instruction cleanup and backups', async () => {
  const home = await mkdtemp(path.join(tmpdir(), 'foundry-adapters-'));
  vi.stubEnv('HOME', home);
  vi.stubEnv('USERPROFILE', home);
  const storage = openFoundryStorage(path.join(home, '.foundry'));
  const app = createApiApp(storage);
  const output: string[] = [];
  const log = vi.spyOn(console, 'log').mockImplementation((value: unknown) => {
    output.push(String(value));
  });
  async function cli(args: string[]) {
    output.length = 0;
    await runCommand(createFoundryCommand(), { rawArgs: args });
    return JSON.parse(output.join('')) as unknown;
  }

  try {
    const listed = await cli(['agents', 'list']) as Agent[];
    expect(listed.map(({ id }) => id)).toEqual(['chatgpt', 'claude-code', 'test-agent']);
    expect(listed.find(({ id }) => id === 'test-agent')).toMatchObject({
      name: 'Test Agent',
      instructionFile: '~/.test-agent/RULES.md',
      capabilities: {
        instructions: { file: '~/.test-agent/RULES.md' },
        skills: { directory: '~/.test-agent/skills' },
      },
    });
    const listResponse = await app.request('/api/agents');
    expect(await listResponse.json()).toEqual(listed);
    expect(await cli(['agents', 'instructions', 'list'])).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: 'test-agent' })]),
    );
    expect(agentRegistry.supporting('skills').map(({ id }) => id))
      .toContain('test-agent');

    const first = await cli(['instructions', 'new', '--name', 'First', '--content', '# First']) as { id: string };
    const second = await cli(['instructions', 'new', '--name', 'Second', '--content', '# Second']) as { id: string };
    await cli(['agents', 'instructions', 'assign', 'test-agent', '--instructions', `${first.id},${second.id}`]);
    const filename = path.join(home, '.test-agent', 'RULES.md');
    expect(existsSync(filename)).toBe(false);
    await cli(['agents', 'instructions', 'enable', 'test-agent']);
    expect(await readFile(filename, 'utf8')).toContain('# First\n\n# Second');
    await writeFile(filename, `Outside text\n${await readFile(filename, 'utf8')}`);
    await cli(['agents', 'instructions', 'assign', 'test-agent', '--instructions', `${second.id},${first.id}`]);
    await cli(['agents', 'instructions', 'reapply', 'test-agent']);
    expect(await readFile(filename, 'utf8')).toContain('# Second\n\n# First');

    const exported = parseImportFiles(readExportFiles(storage));
    expect(exported.agents).toEqual([expect.objectContaining({ id: 'test-agent', instructions: expect.objectContaining({ enabled: true }) })]);
    expect(parseImportData({ ...exported, instructions: [first, second] }).agents).toEqual(exported.agents);
    expect(() => parseImportData({
      ...exported,
      instructions: [first, second],
      agents: [{ ...exported.agents[0], id: 'unknown-agent' }],
    })).toThrow('Invalid agent');

    const firstDeletion = await app.request(`/api/instructions/${first.id}`, { method: 'DELETE' });
    expect(firstDeletion.status).toBe(204);
    expect(await readFile(filename, 'utf8')).not.toContain('# First');
    expect(await readFile(filename, 'utf8')).toContain('# Second');
    await cli(['agents', 'instructions', 'disable', 'test-agent']);
    expect(await readFile(filename, 'utf8')).toBe('Outside text\n');
    await cli(['agents', 'instructions', 'enable', 'test-agent']);
    const secondDeletion = await app.request(`/api/instructions/${second.id}`, { method: 'DELETE' });
    expect(secondDeletion.status).toBe(204);
    expect(await readFile(filename, 'utf8')).toBe('Outside text\n');
    expect(storage.get('agents', 'test-agent')?.instructions).toMatchObject({
      enabled: false,
      instructionIds: [],
    });
    expect(existsSync(path.join(home, '.codex'))).toBe(false);
    expect(existsSync(path.join(home, '.claude'))).toBe(false);
    await cli(['skills', 'create', 'manual', '--name', 'adapter-skill', '--description', 'Test']);
    const assignments = await app.request('/api/skills/agents/assignments');
    expect(await assignments.json()).toMatchObject({
      agents: expect.arrayContaining([expect.objectContaining({ id: 'test-agent' })]),
    });
    const assigned = await app.request('/api/skills/adapter-skill/agents/test-agent', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: '{"assigned":true}',
    });
    expect(await assigned.json()).toEqual({ name: 'adapter-skill', agentIds: ['test-agent'] });
    expect(await readlink(path.join(home, '.test-agent', 'skills', 'adapter-skill'))).toBe(path.join(home, '.foundry', 'skills', 'adapter-skill'));
    const editArgs = ['skills', 'edit', 'adapter-skill', '--name', 'renamed-skill', '--description', 'Updated'];
    await cli(editArgs);
    for (const directory of ['.test-agent']) {
      const link = path.join(home, directory, 'skills', 'renamed-skill');
      expect(await readlink(link)).toBe(path.join(home, '.foundry', 'skills', 'renamed-skill'));
    }
    await cli(['skills', 'delete', 'renamed-skill']);
    for (const directory of ['.test-agent']) {
      await expect(lstat(path.join(home, directory, 'skills', 'renamed-skill'))).rejects.toMatchObject({ code: 'ENOENT' });
    }
  } finally {
    log.mockRestore();
    storage.close();
    vi.unstubAllEnvs();
    await rm(home, { recursive: true, force: true });
  }
});

it('lists installed agent skills independently of saved assignments', async () => {
  const home = await mkdtemp(path.join(tmpdir(), 'foundry-agent-skills-'));
  vi.stubEnv('HOME', home);
  vi.stubEnv('USERPROFILE', home);
  const storage = openFoundryStorage(path.join(home, '.foundry'));
  const openedPaths: string[] = [];
  const openPathService = new OpenPathService(
    home,
    (target) => {
      openedPaths.push(target);
    },
  );
  const app = createApiApp(storage, { openPathService });

  try {
    const skillsDirectory = path.join(home, '.test-agent', 'skills');
    const externalSkill = path.join(home, 'external-skill');
    const intermediateSkill = path.join(home, 'intermediate-skill');
    await mkdir(path.join(skillsDirectory, 'folder-name'), { recursive: true });
    await mkdir(externalSkill, { recursive: true });
    await mkdir(path.join(skillsDirectory, 'invalid'), { recursive: true });
    await writeFile(
      path.join(skillsDirectory, 'folder-name', 'SKILL.md'),
      '---\nname: metadata-name\ndescription: Installed outside Foundry.\n---\n# Folder skill\n',
    );
    await mkdir(path.join(skillsDirectory, 'folder-name', 'nested'));
    await writeFile(path.join(skillsDirectory, 'folder-name', 'nested', 'asset.txt'), 'Asset\n');
    await writeFile(
      path.join(externalSkill, 'SKILL.md'),
      '---\nname: linked-skill\ndescription: Linked from another folder.\n---\n',
    );
    await writeFile(path.join(skillsDirectory, 'invalid', 'SKILL.md'), '# Missing frontmatter\n');
    await writeFile(path.join(skillsDirectory, 'README.md'), 'Not a skill.\n');
    await symlink(externalSkill, intermediateSkill, 'dir');
    await symlink(intermediateSkill, path.join(skillsDirectory, 'linked'), 'dir');
    const foundrySkill = await app.request('/api/skills', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'foundry-skill', description: 'Managed by Foundry.' }),
    });
    expect(foundrySkill.status).toBe(201);
    const foundrySkillPath = path.join(home, '.foundry', 'skills', 'foundry-skill');
    await symlink(foundrySkillPath, path.join(skillsDirectory, 'alias'), 'dir');

    const installed = await app.request('/api/agents/test-agent/skills');
    expect(installed.status).toBe(200);
    expect(await installed.json()).toEqual([
      {
        directoryName: 'alias',
        name: 'foundry-skill',
        description: 'Managed by Foundry.',
        isManaged: true,
        originPath: foundrySkillPath,
      },
      {
        directoryName: 'linked',
        name: 'linked-skill',
        description: 'Linked from another folder.',
        isManaged: false,
        originPath: intermediateSkill,
      },
      {
        directoryName: 'folder-name',
        name: 'metadata-name',
        description: 'Installed outside Foundry.',
        isManaged: false,
      },
    ]);

    const detailResponse = await app.request('/api/agents/test-agent/skills/folder-name');
    expect(detailResponse.status).toBe(200);
    const detail = await detailResponse.json() as {
      files: Array<{ path: string; content?: string | null; children?: unknown[] }>;
    };
    expect(detail).toMatchObject({
      directoryName: 'folder-name',
      name: 'metadata-name',
      description: 'Installed outside Foundry.',
      isManaged: false,
      content: '# Folder skill\n',
    });
    const metadataFile = expect.objectContaining({
      path: 'SKILL.md',
      content: expect.stringContaining('# Folder skill'),
    });
    const assetFile = expect.objectContaining({ path: 'nested/asset.txt', content: 'Asset\n' });
    const nestedFolder = expect.objectContaining({ path: 'nested', children: [assetFile] });
    expect(detail.files).toEqual(expect.arrayContaining([metadataFile, nestedFolder]));

    const managedDetail = await app.request('/api/agents/test-agent/skills/alias');
    expect(managedDetail.status).toBe(200);
    expect(await managedDetail.json()).toMatchObject({
      directoryName: 'alias',
      name: 'foundry-skill',
      isManaged: true,
    });

    const missingDetail = await app.request('/api/agents/test-agent/skills/missing');
    expect(missingDetail.status).toBe(404);
    expect(await missingDetail.json()).toMatchObject({
      error: { code: 'SKILL_NOT_FOUND' },
    });

    const unknownDetail = await app.request('/api/agents/unknown/skills/folder-name');
    expect(unknownDetail.status).toBe(404);
    expect(await unknownDetail.json()).toMatchObject({
      error: { code: 'AGENT_NOT_FOUND' },
    });

    const openedOrigin = await app.request('/api/open-path', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: intermediateSkill }),
    });
    expect(openedOrigin.status).toBe(200);
    expect(await openedOrigin.json()).toEqual({ path: intermediateSkill });
    expect(openedPaths).toEqual([intermediateSkill]);

    const openedFinal = await app.request('/api/open-path', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: externalSkill }),
    });
    expect(openedFinal.status).toBe(403);
    expect(await openedFinal.json()).toMatchObject({
      error: { code: 'OPEN_PATH_NOT_ALLOWED' },
    });

    for (const target of [path.join(skillsDirectory, 'folder-name'), storage.path]) {
      const response = await app.request('/api/open-path', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ path: target }),
      });
      expect(response.status).toBe(403);
    }
    expect(openedPaths).toEqual([intermediateSkill]);

    const missing = await app.request('/api/agents/chatgpt/skills');
    expect(missing.status).toBe(200);
    expect(await missing.json()).toEqual([]);

    const unknown = await app.request('/api/agents/unknown/skills');
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toMatchObject({ error: { code: 'AGENT_NOT_FOUND' } });
  } finally {
    storage.close();
    vi.unstubAllEnvs();
    await rm(home, { recursive: true, force: true });
  }
});

it('brings installed agent skills into Foundry and replaces entries with Foundry links', async () => {
  const home = await mkdtemp(path.join(tmpdir(), 'foundry-agent-bring-in-'));
  vi.stubEnv('HOME', home);
  vi.stubEnv('USERPROFILE', home);
  const storage = openFoundryStorage(path.join(home, '.foundry'));
  const app = createApiApp(storage);

  try {
    const skillsDirectory = path.join(home, '.test-agent', 'skills');
    const externalSkill = path.join(home, 'external-skill');
    await mkdir(path.join(skillsDirectory, 'local-skill'), { recursive: true });
    await writeFile(
      path.join(skillsDirectory, 'local-skill', 'SKILL.md'),
      '---\nname: local-skill\ndescription: Local skill.\n---\nLocal body\n',
    );
    await writeFile(path.join(skillsDirectory, 'local-skill', 'asset.txt'), 'local asset\n');
    await mkdir(externalSkill, { recursive: true });
    await writeFile(
      path.join(externalSkill, 'SKILL.md'),
      '---\nname: linked-skill\ndescription: Linked skill.\n---\nLinked body\n',
    );
    await symlink(externalSkill, path.join(skillsDirectory, 'linked-skill'), 'dir');

    const local = await app.request('/api/agents/test-agent/skills/local-skill/bring-in', {
      method: 'POST',
    });
    expect(local.status).toBe(200);
    expect(await readFile(
      path.join(home, '.foundry', 'skills', 'local-skill', 'asset.txt'),
      'utf8',
    )).toBe('local asset\n');
    const localEntry = await lstat(path.join(skillsDirectory, 'local-skill'));
    expect(localEntry.isSymbolicLink()).toBe(true);
    expect(await readlink(path.join(skillsDirectory, 'local-skill')))
      .toBe(path.join(home, '.foundry', 'skills', 'local-skill'));

    const linked = await app.request('/api/agents/test-agent/skills/linked-skill/bring-in', {
      method: 'POST',
    });
    expect(linked.status).toBe(200);
    expect(await readFile(path.join(externalSkill, 'SKILL.md'), 'utf8')).toContain('Linked body');
    const linkedEntry = await lstat(path.join(skillsDirectory, 'linked-skill'));
    expect(linkedEntry.isSymbolicLink()).toBe(true);
    expect(await readlink(path.join(skillsDirectory, 'linked-skill')))
      .toBe(path.join(home, '.foundry', 'skills', 'linked-skill'));

    const installed = await app.request('/api/agents/test-agent/skills');
    expect(await installed.json()).toEqual([
      expect.objectContaining({ directoryName: 'linked-skill', isManaged: true }),
      expect.objectContaining({ directoryName: 'local-skill', isManaged: true }),
    ]);

    const again = await app.request('/api/agents/test-agent/skills/local-skill/bring-in', {
      method: 'POST',
    });
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({
      error: { code: 'SKILL_ALREADY_MANAGED' },
    });

    const foundry = await app.request('/api/skills', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'existing-skill', description: 'Foundry wins.' }),
    });
    expect(foundry.status).toBe(201);
    await mkdir(path.join(skillsDirectory, 'existing-skill'), { recursive: true });
    await writeFile(
      path.join(skillsDirectory, 'existing-skill', 'SKILL.md'),
      '---\nname: existing-skill\ndescription: Agent version.\n---\nAgent body\n',
    );
    const beforeBringIn = await app.request('/api/agents/test-agent/skills');
    expect(await beforeBringIn.json()).toContainEqual(
      expect.objectContaining({ directoryName: 'existing-skill', isManaged: false }),
    );
    const existing = await app.request('/api/agents/test-agent/skills/existing-skill/bring-in', {
      method: 'POST',
    });
    expect(existing.status).toBe(200);
    const foundryDetail = await app.request('/api/skills/existing-skill');
    expect(await foundryDetail.json()).toMatchObject({
      name: 'existing-skill',
      description: 'Foundry wins.',
    });
    const existingEntry = await lstat(path.join(skillsDirectory, 'existing-skill'));
    expect(existingEntry.isSymbolicLink()).toBe(true);

    await mkdir(path.join(skillsDirectory, 'folder-name'), { recursive: true });
    await writeFile(
      path.join(skillsDirectory, 'folder-name', 'SKILL.md'),
      '---\nname: metadata-name\ndescription: Mismatch.\n---\n',
    );
    const mismatch = await app.request('/api/agents/test-agent/skills/folder-name/bring-in', {
      method: 'POST',
    });
    expect(mismatch.status).toBe(400);

    expect(storage.get('agents', 'test-agent')?.skills?.skillNames).toEqual([
      'local-skill',
      'linked-skill',
      'existing-skill',
    ]);
  } finally {
    storage.close();
    vi.unstubAllEnvs();
    await rm(home, { recursive: true, force: true });
  }
});

it('deletes installed agent skill entries and unlinks symbolic links without touching targets', async () => {
  const home = await mkdtemp(path.join(tmpdir(), 'foundry-agent-skill-delete-'));
  vi.stubEnv('HOME', home);
  vi.stubEnv('USERPROFILE', home);
  const storage = openFoundryStorage(path.join(home, '.foundry'));
  const app = createApiApp(storage);

  try {
    const skillsDirectory = path.join(home, '.test-agent', 'skills');
    const externalSkill = path.join(home, 'external-skill');
    await mkdir(path.join(skillsDirectory, 'local-skill'), { recursive: true });
    await writeFile(
      path.join(skillsDirectory, 'local-skill', 'SKILL.md'),
      '---\nname: local-skill\ndescription: Local skill.\n---\n',
    );
    await writeFile(path.join(skillsDirectory, 'loose.txt'), 'Loose file\n');
    await mkdir(externalSkill, { recursive: true });
    await writeFile(
      path.join(externalSkill, 'SKILL.md'),
      '---\nname: linked-skill\ndescription: Linked skill.\n---\n',
    );
    await symlink(externalSkill, path.join(skillsDirectory, 'linked-skill'), 'dir');

    const created = await app.request('/api/skills', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'managed-skill', description: 'Managed skill.' }),
    });
    expect(created.status).toBe(201);
    const assigned = await app.request('/api/skills/managed-skill/agents/test-agent', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ assigned: true }),
    });
    expect(assigned.status).toBe(200);
    expect(await readlink(path.join(skillsDirectory, 'managed-skill')))
      .toBe(path.join(home, '.foundry', 'skills', 'managed-skill'));

    const directory = await app.request('/api/agents/test-agent/skills/local-skill', {
      method: 'DELETE',
    });
    expect(directory.status).toBe(200);
    expect(await directory.json()).toEqual({
      agentId: 'test-agent',
      directoryName: 'local-skill',
      kind: 'directory',
    });
    expect(existsSync(path.join(skillsDirectory, 'local-skill'))).toBe(false);

    const file = await app.request('/api/agents/test-agent/skills/loose.txt', {
      method: 'DELETE',
    });
    expect(file.status).toBe(200);
    expect(await file.json()).toEqual({
      agentId: 'test-agent',
      directoryName: 'loose.txt',
      kind: 'file',
    });
    expect(existsSync(path.join(skillsDirectory, 'loose.txt'))).toBe(false);

    const link = await app.request('/api/agents/test-agent/skills/linked-skill', {
      method: 'DELETE',
    });
    expect(link.status).toBe(200);
    expect(await link.json()).toEqual({
      agentId: 'test-agent',
      directoryName: 'linked-skill',
      kind: 'link',
    });
    expect(existsSync(path.join(skillsDirectory, 'linked-skill'))).toBe(false);
    expect(existsSync(path.join(externalSkill, 'SKILL.md'))).toBe(true);

    const managed = await app.request('/api/agents/test-agent/skills/managed-skill', {
      method: 'DELETE',
    });
    expect(managed.status).toBe(200);
    expect(await managed.json()).toEqual({
      agentId: 'test-agent',
      directoryName: 'managed-skill',
      kind: 'link',
    });
    expect(existsSync(path.join(skillsDirectory, 'managed-skill'))).toBe(false);
    expect(existsSync(path.join(home, '.foundry', 'skills', 'managed-skill', 'SKILL.md'))).toBe(true);
    expect(storage.get('agents', 'test-agent')?.skills?.skillNames).toEqual([]);

    const missing = await app.request('/api/agents/test-agent/skills/missing', {
      method: 'DELETE',
    });
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({
      error: { code: 'SKILL_NOT_FOUND' },
    });
  } finally {
    storage.close();
    vi.unstubAllEnvs();
    await rm(home, { recursive: true, force: true });
  }
});

it('clears saved assignment only when deleting a Foundry-managed link', async () => {
  const home = await mkdtemp(path.join(tmpdir(), 'foundry-agent-skill-delete-state-'));
  vi.stubEnv('HOME', home);
  vi.stubEnv('USERPROFILE', home);
  const storage = openFoundryStorage(path.join(home, '.foundry'));
  const app = createApiApp(storage);

  try {
    const skillsDirectory = path.join(home, '.test-agent', 'skills');
    const entry = path.join(skillsDirectory, 'assigned-link');
    const externalSkill = path.join(home, 'external-assigned-link');
    await mkdir(externalSkill, { recursive: true });
    await writeFile(
      path.join(externalSkill, 'SKILL.md'),
      '---\nname: assigned-link\ndescription: External assigned link.\n---\n',
    );
    const created = await app.request('/api/skills', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'assigned-link', description: 'Managed assignment.' }),
    });
    expect(created.status).toBe(201);
    const assign = () => app.request('/api/skills/assigned-link/agents/test-agent', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ assigned: true }),
    });
    const remove = () => app.request('/api/agents/test-agent/skills/assigned-link', {
      method: 'DELETE',
    });

    let response = await assign();
    expect(response.status).toBe(200);
    await unlink(entry);
    await symlink(externalSkill, entry, 'dir');
    response = await remove();
    expect(response.status).toBe(200);
    expect(storage.get('agents', 'test-agent')?.skills?.skillNames).toEqual(['assigned-link']);

    response = await assign();
    expect(response.status).toBe(200);
    await unlink(entry);
    await mkdir(entry);
    await writeFile(
      path.join(entry, 'SKILL.md'),
      '---\nname: assigned-link\ndescription: Ordinary assigned directory.\n---\n',
    );
    response = await remove();
    expect(response.status).toBe(200);
    expect(storage.get('agents', 'test-agent')?.skills?.skillNames).toEqual(['assigned-link']);

    response = await assign();
    expect(response.status).toBe(200);
    response = await remove();
    expect(response.status).toBe(200);
    expect(storage.get('agents', 'test-agent')?.skills?.skillNames).toEqual([]);
    expect(existsSync(path.join(home, '.foundry', 'skills', 'assigned-link', 'SKILL.md'))).toBe(true);
  } finally {
    storage.close();
    vi.unstubAllEnvs();
    await rm(home, { recursive: true, force: true });
  }
});

it('clears saved assignment for a dangling Foundry-managed link', async () => {
  const home = await mkdtemp(path.join(tmpdir(), 'foundry-agent-skill-delete-dangling-'));
  vi.stubEnv('HOME', home);
  vi.stubEnv('USERPROFILE', home);
  const storage = openFoundryStorage(path.join(home, '.foundry'));
  const app = createApiApp(storage);

  try {
    const created = await app.request('/api/skills', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'dangling-link', description: 'Dangling managed link.' }),
    });
    expect(created.status).toBe(201);
    const assigned = await app.request('/api/skills/dangling-link/agents/test-agent', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ assigned: true }),
    });
    expect(assigned.status).toBe(200);
    await rm(path.join(home, '.foundry', 'skills', 'dangling-link'), { recursive: true });

    const removed = await app.request('/api/agents/test-agent/skills/dangling-link', {
      method: 'DELETE',
    });
    expect(removed.status).toBe(200);
    expect(await removed.json()).toEqual({
      agentId: 'test-agent',
      directoryName: 'dangling-link',
      kind: 'link',
    });
    expect(storage.get('agents', 'test-agent')?.skills?.skillNames).toEqual([]);
  } finally {
    storage.close();
    vi.unstubAllEnvs();
    await rm(home, { recursive: true, force: true });
  }
});

it('rejects ambiguous IDs and paths outside the fixed home-relative contract', () => {
  const adapter = {
    id: 'example',
    name: 'Example',
    icon: { name: 'openai' },
    capabilities: { instructions: { file: ['.example', 'RULES.md'] } },
  };
  expect(() => new AgentRegistry([adapter, adapter])).toThrow('duplicate agent ID');
  expect(() => new AgentRegistry([
    {
      ...adapter,
      // @ts-expect-error Also reject incomplete registrations loaded at runtime.
      capabilities: {},
    },
  ])).toThrow('Missing instruction configuration');
  for (const file of [[], ['..', 'RULES.md'], ['/tmp', 'RULES.md'], ['C:\\temp'], ['nested/file'], ['']]) {
    expect(() => new AgentRegistry([
      {
        ...adapter,
        capabilities: { instructions: { file } },
      },
    ])).toThrow('Invalid home-relative path');
  }
});
