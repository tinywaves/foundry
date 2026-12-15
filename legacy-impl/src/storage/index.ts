import { ensureFoundryHome, getFoundryHomePath } from './paths';
import { FoundryStorage } from './store';

export { FoundryStorage } from './store';
export { STORAGE_FORMAT_VERSION } from './models';

export function openFoundryStorage(directory = getFoundryHomePath(), agentHomeDirectory?: string): FoundryStorage {
  const storage = new FoundryStorage(directory, agentHomeDirectory);
  try {
    storage.transaction(() => {
      // Acquire the storage lock to recover pending writes and initialize collections on open.
    });
    return storage;
  } catch (error) {
    storage.close();
    throw error;
  }
}

export function initializeFoundryStorage(): FoundryStorage {
  ensureFoundryHome();
  return openFoundryStorage();
}
