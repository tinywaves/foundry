import type { AgentAdapter } from '../adapter';

export const codex = {
  // Preserve the existing profile ID and CLI contract.
  id: 'chatgpt',
  name: 'ChatGPT',
  icon: { name: 'openai', invertInDark: true },
  capabilities: {
    instructions: { file: ['.codex', 'AGENTS.md'] },
    skills: { directory: ['.agents', 'skills'] },
  },
} satisfies AgentAdapter;
