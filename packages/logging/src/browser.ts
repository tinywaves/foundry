import { diagnosticsBatchSize, diagnosticsPath, webDiagnostic } from '@foundry/contracts';
import type { WebDiagnostic } from '@foundry/contracts';
import { errorType, resolveTraceId } from './index';

// Do not use the instrumented client to deliver its own failures. Keep only
// bounded, validated diagnostics in memory during a local server outage.
export function createWebReporter(base: string) {
  const url = new URL(diagnosticsPath, base);
  const queue: WebDiagnostic[] = [];
  let isSending = false;
  async function deliver(batch: WebDiagnostic[]) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(batch),
        credentials: 'omit',
        redirect: 'error',
        signal: AbortSignal.timeout(3000),
      });
      return response.status;
    } catch {
      return 0;
    }
  }
  async function flush() {
    if (isSending) {
      return;
    }
    isSending = true;
    try {
      while (queue.length > 0) {
        const batch = queue.splice(0, diagnosticsBatchSize);
        const status = await deliver(batch);
        if (status > 0 && status < 500) {
          continue;
        }
        // Retry only on the next notification, including an SSE reconnect.
        queue.unshift(...batch);
        queue.splice(0, Math.max(0, queue.length - 32));
        return;
      }
    } finally {
      isSending = false;
    }
  }
  return (report: WebDiagnostic) => {
    const parsed = webDiagnostic.safeParse(report);
    if (!parsed.success) {
      return;
    }

    if (queue.length === 32) {
      queue.shift();
    }
    queue.push({ ...parsed.data, observedAt: Date.now() });
    void flush();
  };
}

export function monitorWindow(report: (entry: WebDiagnostic) => void) {
  addEventListener('error', (event) => {
    report({ event: 'web.error', traceId: resolveTraceId(), errorType: errorType(event.error) });
  });
  addEventListener('unhandledrejection', (event) => {
    report({ event: 'web.rejection', traceId: resolveTraceId(), errorType: errorType(event.reason) });
  });
  report({ event: 'web.ready', traceId: resolveTraceId() });
}
