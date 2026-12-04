import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';

import { AgentsService } from '../src/features/agents/service';
import {
  parseInstructionMarkdown,
  serializeInstruction,
} from '../src/features/instructions/repository';
import { InstructionsService } from '../src/features/instructions/service';
import { createApiApp } from '../src/server/api';
import { openFoundryStorage } from '../src/storage/index';

const { join } = path;

it('rolls back instruction creation, editing and assignment cleanup with the storage transaction', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-instruction-rollback-'));
  const storage = openFoundryStorage(directory);
  const service = new InstructionsService(storage, directory);
  const agents = new AgentsService(storage, service, directory);
  try {
    expect(() => storage.transaction(() => {
      service.create({ name: 'Rolled back', content: '# Uncommitted' });
      throw new Error('abort');
    })).toThrow('abort');
    expect(service.list()).toEqual([]);

    const saved = service.create({ name: 'Original', content: '# Original' });
    const filename = join(directory, 'instructions', `${saved.id}.md`);
    const original = await readFile(filename, 'utf8');
    agents.updateInstructions('chatgpt', [saved.id]);
    expect(() => storage.transaction(() => {
      service.update(saved.id, { name: 'Changed', content: '# Changed' });
      throw new Error('abort');
    })).toThrow('abort');
    expect(await readFile(filename, 'utf8')).toBe(original);

    expect(() => storage.transaction(() => {
      service.delete(saved.id);
      throw new Error('abort');
    })).toThrow('abort');
    expect(service.get(saved.id)).toEqual(saved);
    expect(await readFile(filename, 'utf8')).toBe(original);
    expect(storage.get('agents', 'chatgpt')?.instructions.instructionIds).toEqual([saved.id]);
  } finally {
    storage.close();
    await rm(directory, { recursive: true, force: true });
  }
});

it('recovers a committed instruction write before the next read without reopening storage', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-instruction-read-recovery-'));
  const storage = openFoundryStorage(directory);
  const service = new InstructionsService(storage, directory);
  try {
    const saved = service.create({ name: 'Original', content: '# Original' });
    const recovered = { ...saved, name: 'Recovered', content: '# Recovered', updatedAt: saved.updatedAt + 1 };
    const journal = join(directory, '.transaction.json');
    await writeFile(journal, JSON.stringify({ changes: [
      {
        file: join('instructions', `${saved.id}.md`),
        text: serializeInstruction(recovered),
      },
    ] }));
    expect(service.get(saved.id)).toEqual(recovered);
    expect(service.list()).toEqual([recovered]);
    expect(existsSync(journal)).toBe(false);
  } finally {
    storage.close();
    await rm(directory, { recursive: true, force: true });
  }
});

it('stores each instruction as an atomic Markdown file with frontmatter', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-instructions-'));
  const storage = openFoundryStorage(directory);
  const service = new InstructionsService(storage);

  try {
    const created = service.create({
      name: 'Code review: checklist',
      content: '---\ntitle: body frontmatter\n---\n\n# Review\n\n- Check tests\n',
    });
    const directoryStat = await stat(join(directory, 'instructions'));
    const filename = `${created.id}.md`;
    const filePath = join(directory, 'instructions', filename);
    const fileStat = await stat(filePath);
    const markdown = await readFile(filePath, 'utf8');

    expect(directoryStat.mode & 0o777).toBe(0o700);
    expect(fileStat.mode & 0o777).toBe(0o600);
    expect(markdown).toMatch(/^---\n/u);
    expect(markdown).toContain(`createdAt: ${created.createdAt}`);
    expect(markdown).toContain(`updatedAt: ${created.updatedAt}`);
    expect(parseInstructionMarkdown(markdown, filename)).toEqual(created);
    expect(service.list()).toEqual([created]);
  } finally {
    storage.close();
    await rm(directory, { recursive: true, force: true });
  }
});

it('rejects ISO timestamp strings in instruction frontmatter', () => {
  const id = '0a5fab1b-df3c-4721-8b0c-63ee87856292';
  const markdown = [
    '---',
    `id: ${id}`,
    'name: Legacy timestamp',
    'createdAt: 2026-11-27T17:50:02.798Z',
    'updatedAt: 2026-11-27T17:50:02.798Z',
    '---',
    '',
    '# Legacy',
    '',
  ].join('\n');

  expect(() => parseInstructionMarkdown(markdown, `${id}.md`))
    .toThrow('Invalid instruction file');
});

it('creates and lists instructions through the API with required fields', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-instructions-api-'));
  const storage = openFoundryStorage(directory);
  const app = createApiApp(storage);

  try {
    const response = await app.request('/api/instructions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: '  Review checklist  ',
        content: '# Review\n\nCheck the diff.',
      }),
    });
    expect(response.status).toBe(201);
    const created = await response.json() as {
      id: string;
      name: string;
      content: string;
    };
    expect(created).toMatchObject({
      name: 'Review checklist',
      content: '# Review\n\nCheck the diff.',
    });

    const listResponse = await app.request('/api/instructions');
    expect(listResponse.status).toBe(200);
    expect(await listResponse.json()).toEqual([created]);

    const invalidResponse = await app.request('/api/instructions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Missing content', content: ' '.repeat(3) }),
    });
    expect(invalidResponse.status).toBe(400);
    expect(await invalidResponse.json()).toEqual({
      error: {
        code: 'INVALID_INSTRUCTION_INPUT',
        message: 'content is required',
      },
    });
  } finally {
    storage.close();
    await rm(directory, { recursive: true, force: true });
  }
});

it('lists instructions by name through the service and API', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-instructions-order-'));
  const storage = openFoundryStorage(directory);
  const service = new InstructionsService(storage);
  const app = createApiApp(storage);

  try {
    for (const name of ['Zulu', 'alpha', 'Item 10', 'Beta', 'Item 2']) {
      service.create({ name, content: `# ${name}` });
    }
    const expected = ['alpha', 'Beta', 'Item 2', 'Item 10', 'Zulu'];

    expect(service.list().map(({ name }) => name)).toEqual(expected);

    const listResponse = await app.request('/api/instructions');
    expect(listResponse.status).toBe(200);
    const records = await listResponse.json() as Array<{ name: string }>;
    expect(records.map(({ name }) => name)).toEqual(expected);
  } finally {
    storage.close();
    await rm(directory, { recursive: true, force: true });
  }
});

it('gets and updates one instruction through the service and API', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-instructions-update-'));
  const storage = openFoundryStorage(directory);
  const service = new InstructionsService(storage);
  const app = createApiApp(storage);

  try {
    const created = service.create({
      name: 'Draft',
      content: '# Draft\n\nOld content.',
    });
    expect(service.get(created.id)).toEqual(created);

    const updated = service.update(created.id, {
      name: 'Final checklist',
      content: '# Final\n\nNew content.',
    });
    expect(updated).toMatchObject({
      id: created.id,
      name: 'Final checklist',
      content: '# Final\n\nNew content.',
      createdAt: created.createdAt,
    });
    expect(updated.updatedAt >= created.updatedAt).toBe(true);
    const markdown = await readFile(
      join(directory, 'instructions', `${created.id}.md`),
      'utf8',
    );
    expect(parseInstructionMarkdown(markdown, `${created.id}.md`)).toEqual(updated);

    const detailResponse = await app.request(`/api/instructions/${created.id}`);
    expect(detailResponse.status).toBe(200);
    expect(await detailResponse.json()).toEqual(updated);

    const updateResponse = await app.request(`/api/instructions/${created.id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'API update',
        content: '## API update',
      }),
    });
    expect(updateResponse.status).toBe(200);
    expect(await updateResponse.json()).toMatchObject({
      id: created.id,
      name: 'API update',
      content: '## API update',
      createdAt: created.createdAt,
    });

    const missingResponse = await app.request('/api/instructions/not-an-id');
    expect(missingResponse.status).toBe(404);
    expect(await missingResponse.json()).toEqual({
      error: {
        code: 'INSTRUCTION_NOT_FOUND',
        message: 'Instruction not found: not-an-id',
      },
    });

    const invalidResponse = await app.request(
      `/api/instructions/${created.id}`,
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Missing content', content: ' ' }),
      },
    );
    expect(invalidResponse.status).toBe(400);
    expect(await invalidResponse.json()).toMatchObject({
      error: { code: 'INVALID_INSTRUCTION_INPUT' },
    });
  } finally {
    storage.close();
    await rm(directory, { recursive: true, force: true });
  }
});

it('rewrites enabled agents when an assigned instruction is edited', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-instruction-sync-'));
  const storage = openFoundryStorage(directory);
  const service = new InstructionsService(storage, directory);
  const agentsService = new AgentsService(storage, service, directory);
  const app = createApiApp(storage, {
    agentsService,
    instructionsService: service,
  });

  try {
    const codexFile = join(directory, '.codex', 'AGENTS.md');
    await mkdir(path.dirname(codexFile), { recursive: true });
    await writeFile(codexFile, '# User rules\n\nKeep this content.\n');
    const claudeFile = join(directory, '.claude', 'CLAUDE.md');
    await mkdir(path.dirname(claudeFile), { recursive: true });
    await writeFile(claudeFile, '# Claude user rules\n\nKeep this content.\n');

    const first = service.create({
      name: 'First',
      content: '# First\n\nOld content.',
    });
    const second = service.create({
      name: 'Second',
      content: '# Second\n\nSecond content.',
    });
    agentsService.updateInstructions('chatgpt', [first.id, second.id]);
    agentsService.updateInstructions('claude-code', [first.id]);
    agentsService.setEnabled('chatgpt', true);

    const updateResponse = await app.request(`/api/instructions/${first.id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'First',
        content: '# First\n\nNew content.',
      }),
    });
    expect(updateResponse.status).toBe(200);

    const codexMarkdown = await readFile(codexFile, 'utf8');
    expect(codexMarkdown).toContain('# User rules\n\nKeep this content.\n');
    expect(codexMarkdown).toContain('New content.');
    expect(codexMarkdown).toContain('Second content.');
    expect(codexMarkdown).not.toContain('Old content.');
    expect(codexMarkdown.indexOf('New content.'))
      .toBeLessThan(codexMarkdown.indexOf('Second content.'));
    expect(await readFile(claudeFile, 'utf8')).toBe(
      '# Claude user rules\n\nKeep this content.\n',
    );
  } finally {
    storage.close();
    await rm(directory, { recursive: true, force: true });
  }
});

it('deletes instructions and detaches them from every agent', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-instructions-delete-'));
  const storage = openFoundryStorage(directory);
  const service = new InstructionsService(storage, directory);
  const agentsService = new AgentsService(storage, service, directory);
  const app = createApiApp(storage, {
    agentsService,
    instructionsService: service,
  });

  try {
    const unused = service.create({
      name: 'Unused',
      content: '# Unused',
    });
    const deletionResult = await app.request(
      `/api/instructions/${unused.id}`,
      { method: 'DELETE' },
    );
    expect(deletionResult.status).toBe(204);
    expect(service.list()).toEqual([]);
    await expect(
      stat(join(directory, 'instructions', `${unused.id}.md`)),
    ).rejects.toMatchObject({ code: 'ENOENT' });

    const missingResponse = await app.request(
      `/api/instructions/${unused.id}`,
      { method: 'DELETE' },
    );
    expect(missingResponse.status).toBe(404);
    expect(await missingResponse.json()).toEqual({
      error: {
        code: 'INSTRUCTION_NOT_FOUND',
        message: `Instruction not found: ${unused.id}`,
      },
    });

    const first = service.create({
      name: 'First',
      content: '# First',
    });
    const second = service.create({
      name: 'Second',
      content: '# Second',
    });
    agentsService.updateInstructions('chatgpt', [first.id, second.id]);
    agentsService.setEnabled('chatgpt', true);
    const filePath = join(directory, '.codex', 'AGENTS.md');
    expect(await readFile(filePath, 'utf8')).toContain('# First');

    const firstDeletionResponse = await app.request(
      `/api/instructions/${first.id}`,
      { method: 'DELETE' },
    );
    expect(firstDeletionResponse.status).toBe(204);
    expect(agentsService.list()).toContainEqual({
      id: 'chatgpt',
      name: 'ChatGPT',
      icon: 'openai',
      capabilities: { instructions: { file: '~/.codex/AGENTS.md' }, skills: { directory: '~/.agents/skills' } },
      instructionFile: '~/.codex/AGENTS.md',
      enabled: true,
      instructionIds: [second.id],
    });
    const rewritten = await readFile(filePath, 'utf8');
    expect(rewritten).toContain('# Second');
    expect(rewritten).not.toContain('# First');

    const secondDeletionResponse = await app.request(
      `/api/instructions/${second.id}`,
      { method: 'DELETE' },
    );
    expect(secondDeletionResponse.status).toBe(204);
    expect(agentsService.list()).toContainEqual({
      id: 'chatgpt',
      name: 'ChatGPT',
      icon: 'openai',
      capabilities: { instructions: { file: '~/.codex/AGENTS.md' }, skills: { directory: '~/.agents/skills' } },
      instructionFile: '~/.codex/AGENTS.md',
      enabled: false,
      instructionIds: [],
    });
    const cleared = await readFile(filePath, 'utf8');
    expect(cleared).not.toContain('# Second');
    expect(cleared).not.toContain('foundry:instructions');
  } finally {
    storage.close();
    await rm(directory, { recursive: true, force: true });
  }
});
