import type { ServerEvent } from '@foundry/contracts';
import { eventsPath, serverEvent } from '@foundry/contracts';

export function subscribe(base: string, refresh: (event?: ServerEvent) => void) {
  const url = new URL(eventsPath, base);
  let close: () => void;
  let retry: ReturnType<typeof setTimeout>;

  function connect() {
    // eslint-disable-next-line n/no-unsupported-features/node-builtins -- This subscription runs only in the browser.
    const stream = new EventSource(url);
    close = () => stream.close();
    stream.addEventListener('open', () => refresh());
    stream.addEventListener('message', (event) => {
      const parsed = serverEvent.safeParse(JSON.parse(String(event.data)));
      if (parsed.success) {
        refresh(parsed.data);
      }
    });
    stream.addEventListener('error', () => {
      // EventSource retries network errors itself, but a proxy error can close the stream permanently.
      if (stream.readyState === stream.CLOSED) {
        retry = setTimeout(connect, 5000);
      }
    });
  }

  connect();
  return () => {
    clearTimeout(retry);
    close();
  };
}
