import path from 'node:path';
import type { AgentCapabilities } from '@dhzh/foundry-shared';

import type { AgentAdapter } from './adapter';
import { agentAdapters } from './adapters';

export class AgentRegistry {
  private readonly adapters: readonly AgentAdapter[];

  constructor(adapters: readonly AgentAdapter[]) {
    const ids = new Set<string>();
    for (const adapter of adapters) {
      if (!(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u).test(adapter.id) || ids.has(adapter.id)) {
        throw new Error(`Invalid or duplicate agent ID: ${adapter.id}`);
      }
      ids.add(adapter.id);
      const { instructions, skills } = adapter.capabilities;
      if (!Object.hasOwn(adapter.capabilities, 'instructions')) {
        throw new Error(`Missing instruction configuration for agent: ${adapter.id}`);
      }
      for (const segments of [instructions.file, skills?.directory]) {
        if (segments && (segments.length === 0 || segments.some((segment) =>
          !segment || segment === '.' || segment === '..' || (/[/\\:\0]/u).test(segment)))) {
          throw new Error(`Invalid home-relative path for agent: ${adapter.id}`);
        }
      }
    }
    this.adapters = structuredClone(adapters);
  }

  list(): readonly AgentAdapter[] {
    return this.adapters;
  }

  get(id: string): AgentAdapter | undefined {
    return this.adapters.find((adapter) => adapter.id === id);
  }

  supporting<K extends keyof AgentAdapter['capabilities']>(capability: K) {
    return this.adapters.filter((adapter): adapter is AgentAdapter & {
      capabilities: Required<Pick<AgentAdapter['capabilities'], K>>;
    } => adapter.capabilities[capability] !== undefined);
  }
}

export const agentRegistry = new AgentRegistry(agentAdapters);

export function displayHomePath(segments: readonly string[]): string {
  return `~/${segments.join('/')}`;
}

export function resolveHomePath(homeDirectory: string, segments: readonly string[]): string {
  return path.join(homeDirectory, ...segments);
}

/**
JSON-safe metadata for every feature; absolute filesystem paths stay on the host.
*/
export function describeCapabilities(adapter: AgentAdapter): AgentCapabilities {
  const { instructions, skills } = adapter.capabilities;
  return {
    instructions: { file: displayHomePath(instructions.file) },
    ...(skills && { skills: { directory: displayHomePath(skills.directory) } }),
  };
}
