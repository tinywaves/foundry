import type { SettingsEvent } from '@foundry/contracts';

export function createEvents() {
  type Listener = (event: SettingsEvent) => void;
  const listeners = new Set<Listener>();
  return {
    subscribe: (listener: Listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    publish: (event: SettingsEvent) => {
      for (const listener of listeners) {
        listener(event);
      }
    },
  };
}
