import type { AgentAdapter } from '../adapter';
import { claudeCode } from './claude-code';
import { codex } from './codex';

/**
Register each adapter here; feature consumers must not maintain agent lists.
*/
export const agentAdapters: readonly AgentAdapter[] = [codex, claudeCode];
