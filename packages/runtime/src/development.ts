import { homedir } from 'node:os';
import path from 'node:path';
import process from 'node:process';

export const developmentPort = '11112';

export function configureDevelopment() {
  process.env.FOUNDRY_PORT ??= developmentPort;
  process.env.FOUNDRY_HOME ||= path.join(homedir(), '.foundry-dev');
}
