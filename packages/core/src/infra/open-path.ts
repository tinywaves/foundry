import { execFile } from 'node:child_process';
import { lstat, stat } from 'node:fs/promises';
import process from 'node:process';
import { promisify } from 'node:util';

const execute = promisify(execFile);

export async function openPath(path: string, kind: 'directory' | 'file') {
  // A configured home can be a symlink. Never launch a substitute for a regular file.
  const entry = await (kind === 'directory' ? stat(path) : lstat(path));
  if (kind === 'directory' ? !entry.isDirectory() : !entry.isFile()) {
    throw new Error('Unexpected target type');
  }
  const options = { timeout: 4000, windowsHide: true };
  if (process.platform === 'win32') {
    await execute('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      'Invoke-Item -LiteralPath $env:FOUNDRY_OPEN_PATH -ErrorAction Stop',
    ], { ...options, env: { ...process.env, FOUNDRY_OPEN_PATH: path } });
    return;
  }
  await execute(process.platform === 'darwin' ? '/usr/bin/open' : 'xdg-open', [path], options);
}
