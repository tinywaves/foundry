import { eventsPath, settingsEvent } from '@foundry/contracts';

export function subscribe(base: string, refresh: () => void, onConnectionChange?: (isOpen: boolean) => void) {
  // eslint-disable-next-line n/no-unsupported-features/node-builtins -- This subscription runs only in the browser.
  const stream = new EventSource(new URL(eventsPath, base));
  if (onConnectionChange) {
    stream.addEventListener('open', () => onConnectionChange(true));
    stream.addEventListener('error', () => onConnectionChange(false));
  }
  stream.addEventListener('open', refresh);
  stream.addEventListener('message', (event) => {
    if (settingsEvent.safeParse(JSON.parse(String(event.data))).success) {
      refresh();
    }
  });
  return () => stream.close();
}
