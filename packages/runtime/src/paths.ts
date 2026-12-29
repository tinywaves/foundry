import process from 'node:process';
import { homedir } from 'node:os';
import path from 'node:path';

export function getPaths(home = process.env.FOUNDRY_HOME || path.join(homedir(), '.foundry')) {
  const root = path.resolve(home);
  return {
    root,
    config: path.join(root, 'config.json'),
    database: path.join(root, 'data', 'foundry.db'),
    backups: path.join(root, 'backups'),
    logs: path.join(root, 'logs'),
    runtime: path.join(root, 'runtime'),
  };
}
