import { eventsPath, settingsEvent } from '@foundry/contracts';

export function subscribe(base: string, refresh: () => void) {
  // eslint-disable-next-line n/no-unsupported-features/node-builtins -- This subscription runs only in the browser.
  const stream = new EventSource(new URL(eventsPath, base));
  stream.addEventListener('open', refresh);
  stream.addEventListener('message', (event) => {
    if (settingsEvent.safeParse(JSON.parse(String(event.data))).success) {
      refresh();
    }
  });
  return () => stream.close();
}
