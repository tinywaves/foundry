export class OpenPathApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'OpenPathApiError';
  }
}

export async function openPath(path: string): Promise<{ path: string }> {
  const response = await fetch('/api/open-path', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ path }),
  });
  if (!response.ok) {
    const payload = await response.json() as {
      error?: { code?: string; message?: string };
    };
    throw new OpenPathApiError(
      payload.error?.code ?? 'OPEN_PATH_FAILED',
      payload.error?.message ?? `Request failed with status ${response.status}`,
    );
  }
  return response.json() as Promise<{ path: string }>;
}
