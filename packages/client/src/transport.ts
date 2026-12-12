import { errorResponse } from '@foundry/contracts';

export class ApiError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

export function transport(base: string) {
  return async function request(path: string, options?: RequestInit): Promise<unknown> {
    const response = await fetch(
      new URL(path, base),
      { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000), ...options },
    );
    if (!response.ok) {
      const text = await response.text();
      if (response.headers.get('content-type')?.includes('application/json')) {
        const result = errorResponse.safeParse(JSON.parse(text));
        if (result.success) {
          throw new ApiError(result.data.error.code, result.data.error.message);
        }
      }
      throw new ApiError('HTTP_ERROR', `Server returned HTTP ${response.status}`);
    }
    return response.json();
  };
}
export type Transport = ReturnType<typeof transport>;
