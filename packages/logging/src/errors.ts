import { z } from 'zod';

export const logErrorCode = z.enum([
  'EACCES',
  'EADDRINUSE',
  'EADDRNOTAVAIL',
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'EIO',
  'EISDIR',
  'ELOOP',
  'EMFILE',
  'ENETUNREACH',
  'ENOENT',
  'ENOSPC',
  'ENOTDIR',
  'ENOTFOUND',
  'EPERM',
  'EPIPE',
  'EROFS',
  'ETIMEDOUT',
  'CERT_HAS_EXPIRED',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
  'UND_ERR_SOCKET',
  'SQLITE_BUSY',
  'SQLITE_CANTOPEN',
  'SQLITE_CORRUPT',
  'SQLITE_ERROR',
  'SQLITE_FULL',
  'SQLITE_IOERR',
  'SQLITE_NOTADB',
  'SQLITE_READONLY',
  'UNSUPPORTED_MIGRATION_HISTORY',
  'UNRECOGNIZED_DATABASE',
  'TIMEOUT',
  'HTTP_ERROR',
  'INVALID_JSON',
  'INVALID_MODEL_LIST',
  'INVALID_PAGINATION_CURSOR',
  'NETWORK_ERROR',
  'SYSTEM_PROXY_UNAVAILABLE',
  'INVALID_PROXY',
  'PROXY_ERROR',
  'ABORT_ERR',
  'CANCELLED',
  'INVALID_PORT',
  'INCOMPATIBLE_SERVER',
  'STARTUP_TIMEOUT',
  'CHILD_EXIT',
  'CHECKSUM_MISMATCH',
  'INVALID_CHECKSUM',
  'INVALID_INSTALLER_SIZE',
  'MISSING_CHECKSUM',
  'INVALID_SIGNATURE',
  'MISSING_SIGNATURE',
  'DOWNLOAD_FAILED',
  'CHECK_FAILED',
  'INVALID_RELEASE',
  'UNKNOWN_ERROR',
]);

// Fetch and native APIs wrap system errors. Never serialize their messages or arguments.
export function errorCode(cause: unknown) {
  let error = cause;
  const seen = new Set();
  while (error && typeof error === 'object' && !seen.has(error)) {
    seen.add(error);
    if (error instanceof Error && error.name === 'TimeoutError') {
      return 'TIMEOUT';
    }
    if (error instanceof Error && error.name === 'AbortError') {
      return 'CANCELLED';
    }
    const code = logErrorCode.safeParse('code' in error ? error.code : undefined);
    if (code.success) {
      return code.data;
    }
    error = 'cause' in error ? error.cause : undefined;
  }
}
