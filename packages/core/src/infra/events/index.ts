import type { ServerEvent } from '@foundry/contracts';

export function createEvents() {
  type Listener = (event: ServerEvent) => void;
  const listeners = new Set<Listener>();
  return {
    subscribe: (listener: Listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    publish: (event: ServerEvent) => {
      for (const listener of listeners) {
        listener(event);
      }
    },
  };
}
