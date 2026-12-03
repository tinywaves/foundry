export const STORAGE_DIRECTORIES = {
  instructions: 'instructions',
  skills: 'skills',
  agents: 'agents',
} as const;

export type StorageDirectory = (typeof STORAGE_DIRECTORIES)[keyof typeof STORAGE_DIRECTORIES];

export const STORAGE_TREE_DIRECTORIES = [
  STORAGE_DIRECTORIES.instructions,
  STORAGE_DIRECTORIES.skills,
  STORAGE_DIRECTORIES.agents,
] as const;

export function isStorageDirectory(value: string): value is StorageDirectory {
  return (STORAGE_TREE_DIRECTORIES as readonly string[]).includes(value);
}
