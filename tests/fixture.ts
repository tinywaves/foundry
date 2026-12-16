import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../apps/server/src/app';
import { createCore } from '../packages/core/src';
import { getPaths } from '../packages/runtime/src';

export function temporaryDatabase() {
  const root = mkdtempSync(path.join(tmpdir(), 'foundry-'));
  const options = {
    ...getPaths(root),
    url: 'http://127.0.0.1:12345',
    migrations: fileURLToPath(new URL('../packages/core/migrations/', import.meta.url)),
  };
  return { options, dispose: () => rmSync(root, { recursive: true, force: true }) };
}

export async function openTestApp() {
  const { options, dispose } = temporaryDatabase();
  const core = await createCore(options);
  return {
    app: createApp(core),
    core,
    options,
    close: () => {
      core.close();
      dispose();
    },
  };
}
