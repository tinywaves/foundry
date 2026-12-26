import { resolveTraceId } from '@foundry/logging';
import type { ServerEvent, WebDiagnostic } from '@foundry/contracts';
import { eventsPath, serverEvent } from '@foundry/contracts';

export function subscribe(
  base: string,
  refresh: (event?: ServerEvent) => void,
  report?: (entry: WebDiagnostic) => void,
) {
  const traceId = resolveTraceId();
  let isReconnecting = false;
  const url = new URL(eventsPath, base);
  if (report) {
    // EventSource cannot set a trace header. Keep this ID for automatic reconnects.
    url.searchParams.set('traceId', traceId);
  }
  let close: () => void;
  let retry: ReturnType<typeof setTimeout>;

  function connect() {
    // eslint-disable-next-line n/no-unsupported-features/node-builtins -- This subscription runs only in the browser.
    const stream = new EventSource(url);
    close = () => stream.close();
    stream.addEventListener('open', () => {
      report?.({ event: isReconnecting ? 'web.stream.reconnected' : 'web.stream.opened', traceId });
      isReconnecting = false;
      refresh();
    });
    stream.addEventListener('message', (event) => {
      let data;
      try {
        data = JSON.parse(String(event.data));
      } catch {
        report?.({ event: 'web.stream.invalid', traceId, errorType: 'SyntaxError' });
        return;
      }
      const parsed = serverEvent.safeParse(data);
      if (parsed.success) {
        refresh(parsed.data);
      } else {
        report?.({ event: 'web.stream.invalid', traceId, errorType: 'ZodError' });
      }
    });
    stream.addEventListener('error', () => {
      isReconnecting = true;
      report?.({ event: 'web.stream.retrying', traceId });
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
