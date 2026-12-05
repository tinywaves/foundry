import { existsSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  readlink,
  rm,
  stat,
  symlink,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { runCommand, showUsage } from 'citty';
import { settingsCommand } from '../src/cli/commands/settings';
import { expect, it, vi } from 'vitest';
import { createFoundryCommand } from '../src/cli/main';
import {
  INSTRUCTION_BLOCK_END,
  INSTRUCTION_BLOCK_START,
} from '../src/features/agents/document';
import { openPath } from '../src/lib/open-path';

vi.mock('../src/lib/open-path', () => ({ openPath: vi.fn() }));

const { join } = path;
it('imports a local skill folder through the CLI using a path resolved from cwd', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-local-skill-'));
  stubHome(directory);
  try {
    const source = join(directory, 'source');
    await mkdir(join(source, 'empty'), { recursive: true });
    const markdown = '---\nname: local-cli\ndescription: Local CLI import\nlicense: MIT\n---\n# Body\n';
    await writeFile(join(source, 'SKILL.md'), markdown);
    await writeFile(join(source, 'asset.bin'), new Uint8Array([0, 255, 1]));
    const relativeSource = path.relative(process.cwd(), source);
    expect(await runJsonCommand(['skills', 'create', 'local', relativeSource])).toEqual({
      imported: [{ name: 'local-cli', description: 'Local CLI import', content: '# Body\n' }],
      skipped: [],
    });
    const destination = join(directory, '.foundry/skills/local-cli');
    expect(await readFile(join(destination, 'SKILL.md'), 'utf8')).toBe(markdown);
    expect(await readFile(join(destination, 'asset.bin'))).toEqual(Buffer.from([0, 255, 1]));
    const empty = await lstat(join(destination, 'empty'));
    expect(empty.isDirectory()).toBe(true);
    expect(existsSync(join(directory, '.agents'))).toBe(false);
    expect(existsSync(join(directory, '.claude'))).toBe(false);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('prints root help without initializing storage', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-help-'));
  stubHome(directory);

  try {
    const output = await runJsonCommand([]);
    expect(output).toContain('USAGE foundry');
    expect(existsSync(join(directory, '.foundry'))).toBe(false);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('reads and sets only the current settings keys', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-settings-'));
  stubHome(directory);
  try {
    expect(await runJsonCommand(['settings', 'get'])).toEqual({
      'color-theme': 'system',
      'language': 'system',
      'time-zone': 'America/Los_Angeles',
      'time-format': 'YYYY-MM-DD HH:mm:ss',
      'config-folder': join(directory, '.foundry'),
    });
    for (const [key, value] of [['color-theme', 'dark'], ['language', 'zh-CN'], ['time-zone', 'Asia/Shanghai'], ['time-format', 'HH:mm:ss']]) {
      expect(await runJsonCommand(['settings', 'set', key, value])).toEqual({ key, value });
      expect(await runJsonCommand(['settings', 'get', key])).toBe(value);
    }
    const stored = JSON.parse(await readFile(join(directory, '.foundry', 'settings.json'), 'utf8')) as { workspace: { appearance: { 'color-theme': string } } };
    expect(stored.workspace.appearance['color-theme']).toBe('dark');
    expect(await runJsonCommand(['settings', 'get', 'config-folder'])).toBe(join(directory, '.foundry'));
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('rejects unknown keys, read-only settings and invalid values without writing', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-invalid-'));
  stubHome(directory);
  const previousExitCode = process.exitCode;
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const errors: string[] = [];
  const error = vi.spyOn(console, 'error').mockImplementation((value: unknown) => {
    errors.push(String(value));
  });
  try {
    for (const [args, code, message] of [
      [['settings', 'get', 'unknown-setting'], 'UNKNOWN_SETTING', 'Available keys'],
      [['settings', 'set', 'unknown-setting', 'value'], 'UNKNOWN_SETTING', 'Editable keys'],
      [['settings', 'set', 'config-folder', '/tmp'], 'READ_ONLY_SETTING', 'read-only'],
      [['settings', 'set', 'color-theme', 'invalid'], 'INVALID_SETTINGS_INPUT', 'system | light | dark'],
    ] as const) {
      errors.length = 0;
      process.exitCode = undefined;
      await runCommand(createFoundryCommand(), { rawArgs: [...args] });
      expect(process.exitCode).toBe(1);
      expect(JSON.parse(errors.join(''))).toMatchObject({ error: { code, message: expect.stringContaining(message) as unknown } });
    }
    expect(log).not.toHaveBeenCalled();
    const settings = await readFile(join(directory, '.foundry', 'settings.json'), 'utf8');
    expect(settings).toContain('"color-theme": "system"');
  } finally {
    log.mockRestore();
    error.mockRestore();
    process.exitCode = previousExitCode;
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('exposes the supported business commands and documents allowed setting values', async () => {
  const command = createFoundryCommand();
  expect(Object.keys(command.subCommands ?? {})).toEqual([
    'help',
    'web',
    'settings',
    'instructions',
    'agents',
    'skills',
  ]);
  const output: string[] = [];
  const log = vi.spyOn(console, 'log').mockImplementation((value: unknown) => {
    output.push(String(value));
  });
  try {
    const commands = await (typeof settingsCommand.subCommands === 'function'
      ? settingsCommand.subCommands()
      : settingsCommand.subCommands);
    const set = await (typeof commands?.set === 'function' ? commands.set() : commands?.set);
    if (!set) {
      throw new Error('Settings set command is missing');
    }
    await showUsage(set);
  } finally {
    log.mockRestore();
  }
  const help = output.join('\n');
  expect(help).toContain('Asia/Shanghai');
  expect(help).toContain('YYYY-MM-DD HH:mm:ss');
  expect(help).toContain('zh-TW');
});

it('creates a skill with the manual subcommand under the temporary home', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-skill-create-'));
  stubHome(directory);
  try {
    expect(await runJsonCommand([
      'skills',
      'create',
      'manual',
      '--name',
      'hello',
      '--description',
      'Use when greeting users.',
    ])).toEqual({ name: 'hello', description: 'Use when greeting users.', content: '' });
    expect(await readFile(join(directory, '.foundry', 'skills', 'hello', 'SKILL.md'), 'utf8'))
      .toBe('---\nname: hello\ndescription: Use when greeting users.\n---\n');
    const editArgs = ['skills', 'edit', 'hello', '--name', 'renamed', '--description', 'Updated description'];
    expect(await runJsonCommand(editArgs))
      .toEqual({ name: 'renamed', description: 'Updated description', content: '' });
    expect(existsSync(join(directory, '.foundry', 'skills', 'hello'))).toBe(false);
    expect(await readFile(join(directory, '.foundry', 'skills', 'renamed', 'SKILL.md'), 'utf8'))
      .toContain('description: Updated description');
    expect(await runJsonCommand(['skills', 'delete', 'renamed']))
      .toEqual({ name: 'renamed', description: 'Updated description', content: '' });
    expect(existsSync(join(directory, '.foundry', 'skills', 'renamed'))).toBe(false);
    expect(existsSync(join(directory, '.codex'))).toBe(false);
    expect(existsSync(join(directory, '.claude', 'CLAUDE.md'))).toBe(false);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('reports duplicate and invalid skill names from the CLI without overwriting metadata', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-skill-invalid-'));
  stubHome(directory);
  const previousExitCode = process.exitCode;
  try {
    await runJsonCommand(['skills', 'create', 'manual', '--name', 'hello', '--description', 'Original']);
    const errors: string[] = [];
    const error = vi.spyOn(console, 'error').mockImplementation((value: unknown) => {
      errors.push(String(value));
    });
    try {
      for (const [name, code] of [['hello', 'SKILL_NAME_CONFLICT'], ['../escape', 'INVALID_SKILL_INPUT']]) {
        errors.length = 0;
        process.exitCode = undefined;
        await runCommand(createFoundryCommand(), {
          rawArgs: ['skills', 'create', 'manual', '--name', name, '--description', 'Replacement'],
        });
        expect(process.exitCode).toBe(1);
        expect(JSON.parse(errors.join(''))).toMatchObject({ error: { code } });
      }
    } finally {
      error.mockRestore();
    }
    expect(await readFile(join(directory, '.foundry', 'skills', 'hello', 'SKILL.md'), 'utf8'))
      .toContain('description: Original');
  } finally {
    process.exitCode = previousExitCode;
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('lists, reads and replaces a complete skill file tree through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-skill-files-'));
  stubHome(directory);
  try {
    expect(await runJsonCommand(['skills', 'list'])).toEqual([]);
    await runJsonCommand(['skills', 'create', 'manual', '--name', 'hello', '--description', 'Original']);
    const source = join(directory, '.foundry', 'skills', 'hello');
    await writeFile(join(source, 'SKILL.md'), '---\nname: hello\ndescription: Original\nlicense: MIT\n---\n# Hello');
    expect(await runJsonCommand(['skills', 'list'])).toEqual([{ name: 'hello', description: 'Original' }]);
    const detail = await runJsonCommand(['skills', 'get', 'hello']);
    expect(detail).toEqual({
      name: 'hello',
      description: 'Original',
      content: '# Hello',
      files: [{ path: 'SKILL.md', content: '---\nname: hello\ndescription: Original\nlicense: MIT\n---\n# Hello' }],
    });
    const file = join(directory, 'snapshot.json');
    const files = [
      { path: 'SKILL.md', content: '---\nname: hello\ndescription: Original\nlicense: MIT\n---\n# Updated\n\n你好' },
      { path: 'scripts', children: [{ path: 'scripts/hello.js', content: 'console.log("hello");\n' }] },
      { path: 'empty', children: [] },
    ];
    await writeFile(file, JSON.stringify({ name: 'ignored', description: 'Ignored', content: 'Ignored', files }));
    const saved = await runJsonCommand(['skills', 'save', 'hello', '--file', file]);
    expect(saved).toMatchObject({ name: 'hello', description: 'Original', content: '# Updated\n\n你好' });
    expect(await readFile(join(source, 'scripts', 'hello.js'), 'utf8')).toBe('console.log("hello");\n');
    const emptyFolder = await stat(join(source, 'empty'));
    expect(emptyFolder.isDirectory()).toBe(true);
    expect(await readFile(join(source, 'SKILL.md'), 'utf8')).toBe('---\nname: hello\ndescription: Original\nlicense: MIT\n---\n# Updated\n\n你好');
    // A complete get result can be submitted unchanged.
    await writeFile(file, JSON.stringify(saved));
    expect(await runJsonCommand(['skills', 'save', 'hello', '--file', file])).toEqual(saved);
    await writeFile(file, JSON.stringify({ files: [{ path: 'SKILL.md', content: '---\nname: hello\ndescription: Original\n---\n' }] }));
    expect(await runJsonCommand(['skills', 'save', 'hello', '--file', file])).toMatchObject({ files: [{ path: 'SKILL.md', content: '---\nname: hello\ndescription: Original\n---\n' }] });
    expect(await readdir(source)).toEqual(['SKILL.md']);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('rejects invalid CLI skill snapshots without changing existing files', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-skill-save-invalid-'));
  stubHome(directory);
  const previousExitCode = process.exitCode;
  try {
    await runJsonCommand(['skills', 'create', 'manual', '--name', 'hello', '--description', 'Original']);
    const file = join(directory, 'snapshot.json');
    const errors: string[] = [];
    const error = vi.spyOn(console, 'error').mockImplementation((value: unknown) => {
      errors.push(String(value));
    });
    const output = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      for (const [text, code] of [
        ['{', 'INVALID_SKILL_INPUT'],
        ['{}', 'INVALID_SKILL_INPUT'],
        ['{"files":[]}', 'SKILL_ENTRY_REQUIRED'],
        [JSON.stringify({ files: [{ path: 'SKILL.md', content: 'Changed' }, { path: '../outside', content: 'Escape' }] }), 'INVALID_SKILL_FILE_PATH'],
      ]) {
        await writeFile(file, text);
        errors.length = 0;
        process.exitCode = undefined;
        await runCommand(createFoundryCommand(), { rawArgs: ['skills', 'save', 'hello', '--file', file] });
        expect(process.exitCode).toBe(1);
        expect(JSON.parse(errors.join(''))).toMatchObject({ error: { code } });
      }
      expect(output).not.toHaveBeenCalled();
    } finally {
      error.mockRestore();
      output.mockRestore();
    }
    expect(await readFile(join(directory, '.foundry', 'skills', 'hello', 'SKILL.md'), 'utf8'))
      .toBe('---\nname: hello\ndescription: Original\n---\n');
    expect(existsSync(join(directory, '.foundry', 'skills', 'outside'))).toBe(false);
  } finally {
    process.exitCode = previousExitCode;
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('persists CLI skill assignments, repairs links and preserves other agent assignments', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-skill-assign-'));
  stubHome(directory);
  try {
    for (const name of ['hello', 'other']) {
      await runJsonCommand(['skills', 'create', 'manual', '--name', name, '--description', name]);
    }
    expect(await runJsonCommand(['agents', 'skills', 'list']))
      .toEqual(expect.arrayContaining([
        expect.objectContaining({ id: 'chatgpt', skillNames: [] }),
        expect.objectContaining({ id: 'claude-code', skillNames: [] }),
      ]));
    expect(await runJsonCommand(['agents', 'skills', 'assign', 'chatgpt', '--skill', 'hello']))
      .toEqual({ name: 'hello', agentIds: ['chatgpt'] });
    const codexLink = join(directory, '.agents', 'skills', 'hello');
    const link = await lstat(codexLink);
    expect(link.isSymbolicLink()).toBe(true);
    expect(await readlink(codexLink)).toBe(join(directory, '.foundry', 'skills', 'hello'));
    await unlink(codexLink);
    expect(await runJsonCommand(['agents', 'skills', 'list', 'chatgpt']))
      .toEqual([expect.objectContaining({ id: 'chatgpt', skillNames: ['hello'] })]);
    await runJsonCommand(['agents', 'skills', 'assign', 'chatgpt', '--skill', 'hello']);
    const repairedLink = await lstat(codexLink);
    expect(repairedLink.isSymbolicLink()).toBe(true);
    await runJsonCommand(['agents', 'skills', 'assign', 'chatgpt', '--skill', 'other']);
    await runJsonCommand(['agents', 'skills', 'assign', 'claude-code', '--skill', 'hello']);
    const snapshot = join(directory, 'snapshot.json');
    await writeFile(snapshot, JSON.stringify({ files: [{ path: 'SKILL.md', content: '---\nname: hello\ndescription: Original\n---\nUpdated through CLI' }] }));
    await runJsonCommand(['skills', 'save', 'hello', '--file', snapshot]);
    expect(await readFile(join(codexLink, 'SKILL.md'), 'utf8')).toContain('Updated through CLI');
    expect(await runJsonCommand(['agents', 'skills', 'unassign', 'chatgpt', '--skill', 'hello']))
      .toEqual({ name: 'hello', agentIds: ['claude-code'] });
    await runJsonCommand(['agents', 'skills', 'unassign', 'chatgpt', '--skill', 'hello']);
    expect(existsSync(codexLink)).toBe(false);
    const otherLink = await lstat(join(directory, '.agents', 'skills', 'other'));
    const claudeLink = await lstat(join(directory, '.claude', 'skills', 'hello'));
    expect(otherLink.isSymbolicLink()).toBe(true);
    expect(claudeLink.isSymbolicLink()).toBe(true);
    expect(await runJsonCommand(['agents', 'skills', 'list', 'chatgpt']))
      .toEqual([expect.objectContaining({ skillNames: ['other'] })]);
    const record = JSON.parse(await readFile(join(directory, '.foundry', 'agents', 'chatgpt.json'), 'utf8'));
    expect(record).toMatchObject({ skills: { skillNames: ['other'] } });
    expect(existsSync(join(directory, '.codex', 'AGENTS.md'))).toBe(false);
    expect(existsSync(join(directory, '.claude', 'CLAUDE.md'))).toBe(false);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('lists skills installed in agent directories independently of saved assignments', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-skill-installed-'));
  stubHome(directory);
  try {
    await mkdir(join(directory, '.agents', 'skills', 'alpha-folder'), { recursive: true });
    await mkdir(join(directory, '.agents', 'skills', 'invalid'), { recursive: true });
    await writeFile(
      join(directory, '.agents', 'skills', 'alpha-folder', 'SKILL.md'),
      '---\nname: metadata-name\ndescription: Installed outside Foundry.\n---\n',
    );
    await writeFile(join(directory, '.agents', 'skills', 'invalid', 'SKILL.md'), '# Missing frontmatter\n');

    const chatgpt = {
      id: 'chatgpt',
      name: 'ChatGPT',
      icon: 'openai',
      directory: '~/.agents/skills',
      skills: [
        {
          directoryName: 'alpha-folder',
          name: 'metadata-name',
          description: 'Installed outside Foundry.',
          isManaged: false,
        },
      ],
    };
    expect(await runJsonCommand(['agents', 'skills', 'installed'])).toEqual([
      chatgpt,
      {
        id: 'claude-code',
        name: 'Claude Code',
        icon: 'claudecode',
        directory: '~/.claude/skills',
        skills: [],
      },
    ]);
    expect(await runJsonCommand(['agents', 'skills', 'installed', 'chatgpt'])).toEqual([chatgpt]);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('brings an installed skill into Foundry through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-skill-bring-in-'));
  stubHome(directory);
  try {
    const installed = join(directory, '.agents', 'skills', 'hello');
    await mkdir(installed, { recursive: true });
    await writeFile(
      join(installed, 'SKILL.md'),
      '---\nname: hello\ndescription: Installed outside Foundry.\n---\n',
    );
    await writeFile(join(installed, 'asset.txt'), 'asset\n');

    expect(await runJsonCommand([
      'agents',
      'skills',
      'bring-in',
      'chatgpt',
      '--skill',
      'hello',
    ])).toMatchObject({
      name: 'hello',
      description: 'Installed outside Foundry.',
    });

    const source = join(directory, '.foundry', 'skills', 'hello');
    expect(await readFile(join(source, 'asset.txt'), 'utf8')).toBe('asset\n');
    const entry = await lstat(installed);
    expect(entry.isSymbolicLink()).toBe(true);
    expect(await readlink(installed)).toBe(source);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('deletes installed agent skill entries through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-skill-delete-'));
  stubHome(directory);
  try {
    const installed = join(directory, '.agents', 'skills', 'external');
    await mkdir(installed, { recursive: true });
    await writeFile(
      join(installed, 'SKILL.md'),
      '---\nname: external\ndescription: Installed outside Foundry.\n---\n',
    );

    expect(await runJsonCommand([
      'agents',
      'skills',
      'delete',
      'chatgpt',
      '--skill',
      'external',
    ])).toEqual({
      agentId: 'chatgpt',
      directoryName: 'external',
      kind: 'directory',
    });
    expect(existsSync(installed)).toBe(false);

    await runJsonCommand(['skills', 'create', 'manual', '--name', 'managed', '--description', 'Managed']);
    await runJsonCommand(['agents', 'skills', 'assign', 'chatgpt', '--skill', 'managed']);
    const managed = join(directory, '.agents', 'skills', 'managed');
    const managedEntry = await lstat(managed);
    expect(managedEntry.isSymbolicLink()).toBe(true);

    expect(await runJsonCommand([
      'agents',
      'skills',
      'delete',
      'chatgpt',
      '--skill',
      'managed',
    ])).toEqual({
      agentId: 'chatgpt',
      directoryName: 'managed',
      kind: 'link',
    });
    expect(existsSync(managed)).toBe(false);
    expect(existsSync(join(directory, '.foundry', 'skills', 'managed', 'SKILL.md'))).toBe(true);
    expect(await runJsonCommand(['agents', 'skills', 'list', 'chatgpt']))
      .toEqual([expect.objectContaining({ skillNames: [] })]);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('opens the direct origin of a symbolic-link installed skill through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-skill-open-'));
  stubHome(directory);
  try {
    const origin = join(directory, 'external', 'linked');
    await mkdir(origin, { recursive: true });
    await writeFile(
      join(origin, 'SKILL.md'),
      '---\nname: linked\ndescription: Linked from another folder.\n---\n',
    );
    await mkdir(join(directory, '.agents', 'skills'), { recursive: true });
    await symlink(origin, join(directory, '.agents', 'skills', 'linked'), 'dir');
    const mockedOpenPath = vi.mocked(openPath);
    mockedOpenPath.mockClear();

    expect(await runJsonCommand([
      'agents',
      'skills',
      'open',
      'chatgpt',
      '--skill',
      'linked',
    ])).toEqual({
      agentId: 'chatgpt',
      directoryName: 'linked',
      path: origin,
    });
    expect(mockedOpenPath).toHaveBeenCalledWith(origin);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('applies batch bring-in and delete actions to installed agent skills through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-skill-batch-installed-'));
  stubHome(directory);
  try {
    for (const name of ['external-a', 'external-b']) {
      const installed = join(directory, '.agents', 'skills', name);
      await mkdir(installed, { recursive: true });
      await writeFile(
        join(installed, 'SKILL.md'),
        `---\nname: ${name}\ndescription: Installed ${name}.\n---\n`,
      );
    }
    await runJsonCommand(['skills', 'create', 'manual', '--name', 'managed', '--description', 'Managed']);
    await runJsonCommand(['agents', 'skills', 'assign', 'chatgpt', '--skill', 'managed']);

    const broughtIn = await runJsonCommand([
      'agents',
      'skills',
      'batch',
      'bring-in',
      'chatgpt',
      '--all',
    ]) as { completed: Array<{ name: string; agentId?: string }>; failed: unknown[] };
    expect(broughtIn.failed).toEqual([]);
    expect(broughtIn.completed).toEqual([
      expect.objectContaining({ name: 'external-a', agentId: 'chatgpt' }),
      expect.objectContaining({ name: 'external-b', agentId: 'chatgpt' }),
    ]);
    for (const name of ['external-a', 'external-b']) {
      const installed = join(directory, '.agents', 'skills', name);
      const installedEntry = await lstat(installed);
      expect(installedEntry.isSymbolicLink()).toBe(true);
      expect(await readlink(installed)).toBe(join(directory, '.foundry', 'skills', name));
    }

    const deleted = await runJsonCommand([
      'agents',
      'skills',
      'batch',
      'delete',
      'chatgpt',
      '--skills',
      'external-a,managed',
    ]) as { completed: Array<{ name: string; agentId?: string }>; failed: unknown[] };
    expect(deleted.failed).toEqual([]);
    expect(deleted.completed).toEqual([
      expect.objectContaining({ name: 'external-a', agentId: 'chatgpt' }),
      expect.objectContaining({ name: 'managed', agentId: 'chatgpt' }),
    ]);
    expect(existsSync(join(directory, '.agents', 'skills', 'external-a'))).toBe(false);
    expect(existsSync(join(directory, '.agents', 'skills', 'managed'))).toBe(false);
    expect(await runJsonCommand(['agents', 'skills', 'list', 'chatgpt']))
      .toEqual([expect.objectContaining({ skillNames: ['external-b'] })]);

    const deletedAll = await runJsonCommand([
      'agents',
      'skills',
      'batch',
      'delete',
      'chatgpt',
      '--all',
    ]) as { completed: Array<{ name: string; agentId?: string }>; failed: unknown[] };
    expect(deletedAll.failed).toEqual([]);
    expect(deletedAll.completed).toEqual([expect.objectContaining({ name: 'external-b', agentId: 'chatgpt' })]);
    expect(existsSync(join(directory, '.agents', 'skills', 'external-b'))).toBe(false);
    expect(await runJsonCommand(['agents', 'skills', 'installed', 'chatgpt']))
      .toEqual([expect.objectContaining({ skills: [] })]);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('applies batch skill assignments through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-skill-batch-assignment-'));
  stubHome(directory);
  try {
    await runJsonCommand(['skills', 'create', 'manual', '--name', 'alpha', '--description', 'Alpha']);
    await runJsonCommand(['skills', 'create', 'manual', '--name', 'beta', '--description', 'Beta']);

    const assigned = await runJsonCommand([
      'agents',
      'skills',
      'batch',
      'assign',
      '--skills',
      'alpha,beta',
      '--agents',
      'chatgpt,claude-code',
    ]) as { completed: Array<{ name: string; agentId?: string }>; failed: unknown[] };
    expect(assigned.failed).toEqual([]);
    expect(assigned.completed).toHaveLength(4);
    expect(assigned.completed).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'alpha', agentId: 'chatgpt' }),
      expect.objectContaining({ name: 'alpha', agentId: 'claude-code' }),
      expect.objectContaining({ name: 'beta', agentId: 'chatgpt' }),
      expect.objectContaining({ name: 'beta', agentId: 'claude-code' }),
    ]));
    for (const directoryName of ['.agents', '.claude']) {
      for (const skillName of ['alpha', 'beta']) {
        const entry = await lstat(join(directory, directoryName, 'skills', skillName));
        expect(entry.isSymbolicLink()).toBe(true);
      }
    }

    const unassigned = await runJsonCommand([
      'agents',
      'skills',
      'batch',
      'unassign',
      '--skills',
      'alpha',
      '--agents',
      'chatgpt,claude-code',
    ]) as { completed: Array<{ name: string; agentId?: string }>; failed: unknown[] };
    expect(unassigned.failed).toEqual([]);
    expect(unassigned.completed).toHaveLength(2);
    expect(await runJsonCommand(['agents', 'skills', 'list', 'chatgpt']))
      .toEqual([expect.objectContaining({ skillNames: ['beta'] })]);
    expect(await runJsonCommand(['agents', 'skills', 'list', 'claude-code']))
      .toEqual([expect.objectContaining({ skillNames: ['beta'] })]);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('deletes multiple library skills through the CLI and reports partial failures', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-skill-batch-delete-'));
  stubHome(directory);
  try {
    await runJsonCommand(['skills', 'create', 'manual', '--name', 'alpha', '--description', 'Alpha']);
    await runJsonCommand(['skills', 'create', 'manual', '--name', 'beta', '--description', 'Beta']);

    expect(await runJsonCommand([
      'skills',
      'batch',
      'delete',
      '--skills',
      'alpha,missing',
    ])).toEqual({
      completed: [
        {
          name: 'alpha',
          result: expect.objectContaining({ name: 'alpha' }),
        },
      ],
      failed: [expect.objectContaining({ name: 'missing', code: 'SKILL_NOT_FOUND' })],
    });
    expect(existsSync(join(directory, '.foundry', 'skills', 'alpha'))).toBe(false);
    expect(existsSync(join(directory, '.foundry', 'skills', 'beta'))).toBe(true);

    expect(await runJsonCommand(['skills', 'batch', 'delete', '--all'])).toEqual({
      completed: [
        {
          name: 'beta',
          result: expect.objectContaining({ name: 'beta' }),
        },
      ],
      failed: [],
    });
    expect(existsSync(join(directory, '.foundry', 'skills', 'beta'))).toBe(false);
    expect(await runJsonCommand(['skills', 'list'])).toEqual([]);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('reports missing skills and unsupported agents while replacing occupied assignments through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-skill-errors-'));
  stubHome(directory);
  const previousExitCode = process.exitCode;
  try {
    await runJsonCommand(['skills', 'create', 'manual', '--name', 'hello', '--description', 'Hello']);
    await runJsonCommand(['agents', 'skills', 'assign', 'chatgpt', '--skill', 'hello']);
    const destination = join(directory, '.agents', 'skills', 'hello');
    await unlink(destination);
    await writeFile(destination, 'User file');
    const errors: string[] = [];
    const error = vi.spyOn(console, 'error').mockImplementation((value: unknown) => {
      errors.push(String(value));
    });
    try {
      for (const [args, code] of [
        [['skills', 'get', 'missing'], 'SKILL_NOT_FOUND'],
        [['agents', 'skills', 'list', 'unknown'], 'SKILL_AGENT_NOT_FOUND'],
        [['agents', 'skills', 'installed', 'unknown'], 'SKILL_AGENT_NOT_FOUND'],
        [['agents', 'skills', 'bring-in', 'unknown', '--skill', 'hello'], 'SKILL_AGENT_NOT_FOUND'],
        [['agents', 'skills', 'delete', 'unknown', '--skill', 'hello'], 'SKILL_AGENT_NOT_FOUND'],
        [['agents', 'skills', 'assign', 'unknown', '--skill', 'hello'], 'SKILL_AGENT_NOT_FOUND'],
        [['agents', 'skills', 'bring-in', 'chatgpt', '--skill', 'missing'], 'SKILL_NOT_FOUND'],
        [['agents', 'skills', 'delete', 'chatgpt', '--skill', 'missing'], 'SKILL_NOT_FOUND'],
        [['agents', 'skills', 'assign', 'chatgpt', '--skill', 'missing'], 'SKILL_NOT_FOUND'],
        [['agents', 'skills', 'batch', 'bring-in', 'chatgpt'], 'BATCH_SELECTION_INVALID'],
        [['agents', 'skills', 'batch', 'assign', '--skills', 'hello', '--agents', 'unknown'], 'SKILL_AGENT_NOT_FOUND'],
        [['skills', 'batch', 'delete'], 'BATCH_SELECTION_INVALID'],
        [['skills', 'batch', 'delete', '--skills', 'hello', '--all'], 'BATCH_SELECTION_INVALID'],
      ] as const) {
        errors.length = 0;
        process.exitCode = undefined;
        await runCommand(createFoundryCommand(), { rawArgs: [...args] });
        expect(process.exitCode).toBe(1);
        expect(JSON.parse(errors.join(''))).toMatchObject({ error: { code } });
      }
    } finally {
      error.mockRestore();
    }
    await runJsonCommand(['agents', 'skills', 'unassign', 'chatgpt', '--skill', 'hello']);
    expect(await readFile(destination, 'utf8')).toBe('User file');
    expect(await runJsonCommand(['agents', 'skills', 'assign', 'chatgpt', '--skill', 'hello']))
      .toEqual({ name: 'hello', agentIds: ['chatgpt'] });
    expect(await readlink(destination)).toBe(join(directory, '.foundry', 'skills', 'hello'));
    expect(await runJsonCommand(['agents', 'skills', 'unassign', 'chatgpt', '--skill', 'missing']))
      .toEqual({ name: 'missing', agentIds: [] });
  } finally {
    process.exitCode = previousExitCode;
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('creates and lists instructions through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-instructions-'));
  stubHome(directory);

  try {
    const created = await runJsonCommand([
      'instructions',
      'new',
      '--name',
      'Release checklist',
      '--content',
      '# Release\n\n- Run tests',
    ]) as {
      id: string;
      name: string;
      content: string;
      createdAt: number;
      updatedAt: number;
    };
    expect(created).toMatchObject({
      name: 'Release checklist',
      content: '# Release\n\n- Run tests',
    });
    const markdown = await readFile(
      join(directory, '.foundry', 'instructions', `${created.id}.md`),
      'utf8',
    );
    expect(markdown).toContain('name: Release checklist');
    expect(markdown).toContain(`createdAt: ${created.createdAt}`);
    expect(markdown).toContain(`updatedAt: ${created.updatedAt}`);
    expect(markdown).toContain('# Release\n\n- Run tests');

    const listed = await runJsonCommand(['instructions', 'list']);
    expect(listed).toEqual([created]);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('gets and edits one instruction through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-instruction-edit-'));
  stubHome(directory);

  try {
    const created = await runJsonCommand([
      'instructions',
      'new',
      '--name',
      'Draft',
      '--content',
      '# Draft',
    ]) as { id: string };
    expect(await runJsonCommand(['instructions', 'get', created.id]))
      .toEqual(created);

    const updated = await runJsonCommand([
      'instructions',
      'edit',
      created.id,
      '--name',
      'Final',
      '--content',
      '# Final\n\nUpdated.',
    ]);
    expect(updated).toMatchObject({
      id: created.id,
      name: 'Final',
      content: '# Final\n\nUpdated.',
    });
    expect(await runJsonCommand(['instructions', 'get', created.id]))
      .toEqual(updated);
    expect(await runJsonCommand(['instructions', 'list'])).toEqual([updated]);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('reports missing instructions through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-instruction-missing-'));
  stubHome(directory);
  const previousExitCode = process.exitCode;
  const errors: string[] = [];
  const error = vi.spyOn(console, 'error').mockImplementation((value: unknown) => {
    errors.push(String(value));
  });

  try {
    for (const args of [
      ['instructions', 'get', 'missing-id'],
      ['instructions', 'edit', 'missing-id', '--name', 'Name', '--content', 'Body'],
      ['instructions', 'delete', 'missing-id'],
    ]) {
      errors.length = 0;
      process.exitCode = undefined;
      await runCommand(createFoundryCommand(), { rawArgs: args });
      expect(process.exitCode).toBe(1);
      expect(JSON.parse(errors.join(''))).toMatchObject({
        error: { code: 'INSTRUCTION_NOT_FOUND' },
      });
    }
  } finally {
    error.mockRestore();
    process.exitCode = previousExitCode;
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('deletes CLI instructions and detaches them from agents', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-instruction-delete-'));
  stubHome(directory);
  const previousExitCode = process.exitCode;

  try {
    const unused = await runJsonCommand([
      'instructions',
      'new',
      '--name',
      'Unused',
      '--content',
      '# Unused',
    ]) as { id: string };
    expect(await runJsonCommand(['instructions', 'delete', unused.id]))
      .toMatchObject({ id: unused.id });
    expect(existsSync(
      join(directory, '.foundry', 'instructions', `${unused.id}.md`),
    )).toBe(false);
    expect(await runJsonCommand(['instructions', 'list'])).toEqual([]);

    const assigned = await runJsonCommand([
      'instructions',
      'new',
      '--name',
      'Assigned',
      '--content',
      '# Assigned',
    ]) as { id: string };
    await runJsonCommand([
      'agents',
      'instructions',
      'assign',
      'chatgpt',
      '--instructions',
      assigned.id,
    ]);

    expect(await runJsonCommand(['instructions', 'delete', assigned.id]))
      .toMatchObject({ id: assigned.id });
    expect(existsSync(
      join(directory, '.foundry', 'instructions', `${assigned.id}.md`),
    )).toBe(false);
    expect(await runJsonCommand(['agents', 'list'])).toContainEqual({
      id: 'chatgpt',
      name: 'ChatGPT',
      icon: 'openai',
      capabilities: { instructions: { file: '~/.codex/AGENTS.md' }, skills: { directory: '~/.agents/skills' } },
      instructionFile: '~/.codex/AGENTS.md',
      enabled: false,
      instructionIds: [],
    });
  } finally {
    process.exitCode = previousExitCode;
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('orchestrates agent instructions through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-agents-'));
  stubHome(directory);

  try {
    const first = await runJsonCommand([
      'instructions',
      'new',
      '--name',
      'First',
      '--content',
      '# First\n\nUse the first instruction.',
    ]) as { id: string };
    const second = await runJsonCommand([
      'instructions',
      'new',
      '--name',
      'Second',
      '--content',
      '# Second\n\nUse the second instruction.',
    ]) as { id: string };

    expect(await runJsonCommand(['agents', 'list'])).toEqual([
      {
        id: 'chatgpt',
        name: 'ChatGPT',
        icon: 'openai',
        capabilities: { instructions: { file: '~/.codex/AGENTS.md' }, skills: { directory: '~/.agents/skills' } },
        instructionFile: '~/.codex/AGENTS.md',
        enabled: false,
        instructionIds: [],
      },
      {
        id: 'claude-code',
        name: 'Claude Code',
        icon: 'claudecode',
        capabilities: { instructions: { file: '~/.claude/CLAUDE.md' }, skills: { directory: '~/.claude/skills' } },
        instructionFile: '~/.claude/CLAUDE.md',
        enabled: false,
        instructionIds: [],
      },
    ]);

    expect(await runJsonCommand([
      'agents',
      'instructions',
      'assign',
      'claude-code',
      '--instructions',
      `${second.id},${first.id}`,
    ])).toMatchObject({
      id: 'claude-code',
      enabled: false,
      instructionIds: [second.id, first.id],
    });
    expect(existsSync(join(directory, '.claude', 'CLAUDE.md'))).toBe(false);

    expect(await runJsonCommand([
      'agents',
      'instructions',
      'list',
      'claude-code',
    ])).toEqual([
      {
        id: 'claude-code',
        name: 'Claude Code',
        instructionFile: '~/.claude/CLAUDE.md',
        enabled: false,
        instructions: [
          { id: second.id, name: 'Second' },
          { id: first.id, name: 'First' },
        ],
      },
    ]);

    expect(await runJsonCommand([
      'agents',
      'instructions',
      'enable',
      'claude-code',
    ])).toMatchObject({
      id: 'claude-code',
      enabled: true,
      instructionIds: [second.id, first.id],
    });
    const claudeFile = join(directory, '.claude', 'CLAUDE.md');
    const markdown = await readFile(claudeFile, 'utf8');
    expect(markdown).toContain(INSTRUCTION_BLOCK_START);
    expect(markdown).toContain(INSTRUCTION_BLOCK_END);
    expect(markdown.indexOf('Use the second instruction.'))
      .toBeLessThan(markdown.indexOf('Use the first instruction.'));

    await runJsonCommand(['agents', 'instructions', 'reapply', 'claude-code']);
    expect(await readFile(claudeFile, 'utf8')).toBe(markdown);

    expect(await runJsonCommand([
      'agents',
      'instructions',
      'disable',
      'claude-code',
    ])).toMatchObject({
      enabled: false,
      instructionIds: [second.id, first.id],
    });
    expect(await readFile(claudeFile, 'utf8')).toBe('');

    expect(await runJsonCommand([
      'agents',
      'instructions',
      'assign',
      'claude-code',
      '--instructions',
      '',
    ])).toMatchObject({
      enabled: false,
      instructionIds: [],
    });
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('rejects unknown agents and instructions through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-agent-errors-'));
  stubHome(directory);
  const previousExitCode = process.exitCode;
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const errors: string[] = [];
  const error = vi.spyOn(console, 'error').mockImplementation((value: unknown) => {
    errors.push(String(value));
  });

  try {
    for (const [args, code] of [
      [
        ['agents', 'instructions', 'enable', 'unknown'],
        'AGENT_NOT_FOUND',
      ],
      [
        ['agents', 'instructions', 'list', 'unknown'],
        'AGENT_NOT_FOUND',
      ],
      [
        [
          'agents',
          'instructions',
          'assign',
          'chatgpt',
          '--instructions',
          'missing-id',
        ],
        'UNKNOWN_INSTRUCTION',
      ],
      [
        [
          'agents',
          'instructions',
          'assign',
          'chatgpt',
          '--instructions',
          'same-id,same-id',
        ],
        'DUPLICATE_INSTRUCTION',
      ],
    ] as const) {
      errors.length = 0;
      process.exitCode = undefined;
      await runCommand(createFoundryCommand(), { rawArgs: [...args] });
      expect(process.exitCode).toBe(1);
      expect(JSON.parse(errors.join(''))).toMatchObject({ error: { code } });
    }
    expect(log).not.toHaveBeenCalled();
    expect(await readdir(join(directory, '.foundry', 'agents'))).toEqual([]);
  } finally {
    log.mockRestore();
    error.mockRestore();
    process.exitCode = previousExitCode;
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('copies the bundled Foundry skill through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-skill-'));
  stubHome(directory);

  try {
    const downloaded = await runJsonCommand([
      'settings',
      'download-skill',
      '--target',
      '.agents,.claude',
    ]) as {
      installed: Array<{ target: string; destination: string }>;
    };
    expect(downloaded).toEqual({
      installed: [
        {
          target: 'agents',
          destination: join(directory, '.agents', 'skills', 'foundry'),
        },
        {
          target: 'claude',
          destination: join(directory, '.claude', 'skills', 'foundry'),
        },
      ],
    });
    const skill = await readFile(
      join(directory, '.agents', 'skills', 'foundry', 'SKILL.md'),
      'utf8',
    );
    expect(skill).toContain('name: foundry');
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it('exports and imports a backup through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-cli-transfer-'));
  stubHome(directory);
  vi.stubEnv('FOUNDRY_PASSPHRASE', 'cli backup passphrase');

  try {
    await runJsonCommand(['settings', 'set', 'color-theme', 'dark']);
    await runJsonCommand(['settings', 'set', 'language', 'zh-CN']);
    const instruction = await runJsonCommand(['instructions', 'new', '--name', 'Backup instruction', '--content', '# CLI backup']) as { id: string };
    await runJsonCommand(['agents', 'instructions', 'assign', 'chatgpt', '--instructions', instruction.id]);
    await runJsonCommand(['agents', 'instructions', 'enable', 'chatgpt']);
    await runJsonCommand(['skills', 'create', 'manual', '--name', 'backup-skill', '--description', 'CLI backup skill']);
    await runJsonCommand(['agents', 'skills', 'assign', 'chatgpt', '--skill', 'backup-skill']);
    const agentFile = join(directory, '.codex', 'AGENTS.md');
    const originalDocument = await readFile(agentFile, 'utf8');
    const skillLink = join(directory, '.agents', 'skills', 'backup-skill');
    const originalLink = await lstat(skillLink);
    const backupPath = join(directory, 'backup.foundry-backup');
    const exported = await runJsonCommand([
      'settings',
      'export',
      '--output',
      backupPath,
    ]) as { filePath: string };
    expect(exported).toEqual({ filePath: backupPath });
    const backupStat = await stat(backupPath);
    expect(backupStat.mode & 0o777).toBe(0o600);

    await runJsonCommand(['settings', 'set', 'color-theme', 'light']);
    await runJsonCommand(['settings', 'set', 'language', 'en-US']);
    const imported = await runJsonCommand([
      'settings',
      'import',
      backupPath,
    ]) as { status: string };
    expect(imported).toEqual({ status: 'imported' });
    expect(await runJsonCommand(['settings', 'get'])).toMatchObject({
      'color-theme': 'dark',
      'language': 'zh-CN',
    });
    expect(await readFile(agentFile, 'utf8')).toBe(originalDocument);
    const importedLink = await lstat(skillLink);
    expect(importedLink.ino).toBe(originalLink.ino);
    const agentRecord = await readFile(join(directory, '.foundry', 'agents', 'chatgpt.json'), 'utf8');
    expect(JSON.parse(agentRecord)).toMatchObject({
      instructions: { enabled: false, instructionIds: [] },
      skills: { skillNames: [] },
    });
    await writeFile(agentFile, 'New outside text\n');
    await unlink(skillLink);
    expect(await runJsonCommand(['settings', 'import', backupPath, '--apply-agents'])).toEqual({ status: 'imported' });
    expect(await readFile(agentFile, 'utf8')).toContain('New outside text\n');
    expect(await readFile(agentFile, 'utf8')).toContain('# CLI backup');
    expect(await readlink(skillLink)).toBe(join(directory, '.foundry', 'skills', 'backup-skill'));
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

async function runJsonCommand(rawArgs: string[]): Promise<unknown> {
  const output: string[] = [];
  const log = vi.spyOn(console, 'log').mockImplementation((...values: unknown[]) => {
    output.push(values.map(String).join(' '));
  });
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const previousExitCode = process.exitCode;
  process.exitCode = undefined;

  try {
    await runCommand(createFoundryCommand(), { rawArgs });
    expect(process.exitCode).toBeUndefined();
    expect(error).not.toHaveBeenCalled();
    return parseOutput(output.join('\n'));
  } finally {
    log.mockRestore();
    error.mockRestore();
    process.exitCode = previousExitCode;
  }
}

function parseOutput(output: string): unknown {
  try {
    return JSON.parse(output) as unknown;
  } catch {
    return output;
  }
}

function stubHome(directory: string): void {
  vi.stubEnv('HOME', directory);
  vi.stubEnv('USERPROFILE', directory);
}
