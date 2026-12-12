import { defineCommand } from 'citty';
import process from 'node:process';
import type {
  BundledSkillStatus,
  BundledSkillStatusResult,
  BundledSkillTarget,
} from '@dhzh/foundry-shared';
import { BundledSkillCopyService } from '../../features/settings/skill-copy-service';
import { startServer } from '../../server/start';
import { assertPortAvailable } from '../../server/port';
import { initializeFoundryStorage } from '../../storage/index';
import { openInBrowser } from '../open-browser';

const HOSTNAME = '127.0.0.1';
const PORT = 11_111;

export const webCommand = defineCommand({
  meta: {
    name: 'web',
    description: 'Start the Foundry local Web UI',
  },
  args: {
    open: {
      type: 'boolean',
      description: 'Open the Web UI in the default browser',
      negativeDescription: 'Do not open the browser',
      default: true,
    },
  },
  async run({ args }) {
    try {
      await assertPortAvailable(HOSTNAME, PORT);
    } catch (error) {
      reportWebError(error);
      return;
    }

    const storage = initializeFoundryStorage();

    const skillStatus = await readBundledSkillStatus();

    startServer({
      storage,
      onListening({ url }) {
        printBundledSkillStatus(skillStatus);
        console.info(`Foundry is running at ${url}`);

        if (args.open) {
          openInBrowser(url);
        }
      },
    });
  },
});

const skillTargetLabels: Record<BundledSkillTarget, string> = {
  agents: 'ChatGPT (.agents)',
  claude: 'Claude Code (.claude)',
};

const skillStatusLabels: Record<BundledSkillStatus, string> = {
  missing: 'not installed',
  outdated: 'differs from the bundled skill',
  current: 'up to date',
};

const skillStatusSymbols: Record<BundledSkillStatus, string> = {
  missing: '✗',
  outdated: '!',
  current: '✓',
};

const skillStatusColors: Record<BundledSkillStatus, string> = {
  missing: '31',
  outdated: '33',
  current: '32',
};

async function readBundledSkillStatus(): Promise<
  BundledSkillStatusResult | undefined
> {
  try {
    return await new BundledSkillCopyService().getStatus();
  } catch {
    return undefined;
  }
}

function printBundledSkillStatus(
  status: BundledSkillStatusResult | undefined,
): void {
  if (!status) {
    console.warn(`  ${paint('31', '✗ Unable to check the Foundry skill')}`);
    return;
  }

  console.info(`Foundry skill (v${status.version})`);
  for (const target of status.targets) {
    const label = skillTargetLabels[target.target].padEnd(22);
    console.info(
      `  ${label}${paint(
        skillStatusColors[target.status],
        `${skillStatusSymbols[target.status]} ${skillStatusLabels[target.status]}`,
      )}`,
    );
  }

  const outdated = status.targets.filter(
    ({ status: targetStatus }) => targetStatus !== 'current',
  );
  if (outdated.length === 0) {
    return;
  }

  const targets = outdated
    .map(({ target }) => target === 'agents' ? '.agents' : '.claude')
    .join(',');
  console.info(
    `  Refresh: foundry settings download-skill --target ${targets}`,
  );
}

function paint(color: string, value: string): string {
  return isColorSupported() ? `\u{1B}[${color}m${value}\u{1B}[0m` : value;
}

function isColorSupported(): boolean {
  if (process.env.NO_COLOR !== undefined) {
    return false;
  }
  if (process.env.FORCE_COLOR !== undefined) {
    return process.env.FORCE_COLOR !== '0';
  }
  return process.stdout.isTTY;
}

function reportWebError(error: unknown): void {
  console.error(JSON.stringify({
    error: {
      code: 'WEB_START_FAILED',
      message: error instanceof Error ? error.message : String(error),
    },
  }, null, 2));
  process.exitCode = 1;
}
