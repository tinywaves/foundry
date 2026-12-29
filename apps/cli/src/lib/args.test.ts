import { defineCommand, runCommand } from 'citty';
import { expect, it, vi } from 'vitest';
import { restore } from '../commands/data/restore';
import { remove } from '../commands/data/source/remove';
import { repair } from '../commands/data/source/repair';
import { deleteProvider } from '../commands/providers/delete';
import { failure } from './output';

vi.mock('./output', () => ({ failure: vi.fn() }));

it.each([
  ['remove', 'source-id'],
  ['repair'],
  ['restore', 'backup.foundry'],
  ['delete', 'provider-id'],
])('requires one standalone --confirm before running %s', async (...command) => {
  const run = vi.fn<() => Promise<void>>();
  const cli = defineCommand({
    subCommands: { remove: remove(run), repair: repair(run), restore: restore(run), delete: deleteProvider(run) },
  });
  for (const flags of [
    [],
    ['--confirm', 'false'],
    ['--confirm', '0'],
    ['--confirm=0'],
    ['--confirm=false'],
    ['--confirm=true'],
    ['--confirm', '--confirm'],
    ['--no-confirm', '--confirm'],
    ['--confirm=false', '--confirm'],
  ]) {
    vi.mocked(failure).mockClear();
    await runCommand(cli, { rawArgs: [...command, ...flags, '--json'] });
    expect(failure).toHaveBeenCalledExactlyOnceWith(expect.any(Error), true, 'CONFIRMATION_REQUIRED');
    expect(run).not.toHaveBeenCalled();
  }
  await runCommand(cli, { rawArgs: [...command, '--port', '12345', '--confirm', '--json'] });
  await runCommand(cli, { rawArgs: [command[0], '--confirm', ...command.slice(1), '--json', '--port=12345'] });
  expect(run).toHaveBeenCalledTimes(2);
});

it('rejects an ambiguous confirmation value when the backup path is missing', async () => {
  const run = vi.fn<() => Promise<void>>();
  for (const value of ['false', '0', 'true', 'OFF', 'no']) {
    vi.mocked(failure).mockClear();
    await runCommand(restore(run), { rawArgs: ['--confirm', value] });
    expect(failure).toHaveBeenCalledExactlyOnceWith(expect.any(Error), undefined, 'CONFIRMATION_REQUIRED');
    expect(run).not.toHaveBeenCalled();
  }
  await runCommand(restore(run), { rawArgs: ['--confirm', './false'] });
  expect(run).toHaveBeenCalledOnce();
});
