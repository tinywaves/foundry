import type { AgentAdapter } from '../adapter';

export const claudeCode = {
  id: 'claude-code',
  name: 'Claude Code',
  icon: { name: 'claudecode', asset: 'claudecode-color' },
  capabilities: {
    instructions: { file: ['.claude', 'CLAUDE.md'] },
    skills: { directory: ['.claude', 'skills'] },
  },
} satisfies AgentAdapter;
