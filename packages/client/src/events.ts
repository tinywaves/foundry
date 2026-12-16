import type { ServerEvent } from '@foundry/contracts';
import { eventsPath, serverEvent } from '@foundry/contracts';

export function subscribe(base: string, refresh: (event?: ServerEvent) => void, onConnectionChange?: (isOpen: boolean) => void) {
  // eslint-disable-next-line n/no-unsupported-features/node-builtins -- This subscription runs only in the browser.
  const stream = new EventSource(new URL(eventsPath, base));
  if (onConnectionChange) {
    stream.addEventListener('open', () => onConnectionChange(true));
    stream.addEventListener('error', () => onConnectionChange(false));
  }
  stream.addEventListener('open', () => refresh());
  stream.addEventListener('message', (event) => {
    const parsed = serverEvent.safeParse(JSON.parse(String(event.data)));
    if (parsed.success) {
      refresh(parsed.data);
    }
  });
  return () => stream.close();
}
