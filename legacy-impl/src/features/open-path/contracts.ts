export class OpenPathError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: 400 | 403 | 404,
  ) {
    super(message);
    this.name = 'OpenPathError';
  }
}

export function parseOpenPathInput(value: unknown): { path: string } {
  if (!isRecord(value)
    || typeof value.path !== 'string'
    || value.path.length === 0
    || value.path.includes('\0')) {
    throw new OpenPathError(
      'INVALID_OPEN_PATH',
      'path must be a non-empty filesystem path',
      400,
    );
  }
  return { path: value.path };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
