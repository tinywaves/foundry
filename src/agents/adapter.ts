/**
Fixed paths are relative to the OS user home; never supplied by API callers.
*/
export interface AgentAdapter {
  id: string;
  name: string;
  icon: { name: string; asset?: string; invertInDark?: boolean };
  capabilities: {
    instructions: { file: readonly string[] };
    skills?: { directory: readonly string[] };
  };
}
