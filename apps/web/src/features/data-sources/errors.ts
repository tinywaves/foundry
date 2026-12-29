import { ApiError } from '@foundry/client';
import type { TFunction } from 'i18next';
import type { MessageKey } from '#app/i18n';

export const connectionNotificationId = 'sources-connection';

const errors: Record<string, MessageKey | undefined> = {
  SOURCE_AUTH: 'sources.auth',
  SOURCE_D1_ROUTE: 'sources.d1Route',
  SOURCE_D1_NOT_FOUND: 'sources.d1NotFound',
  SOURCE_D1_LIMIT: 'sources.d1Limit',
  SOURCE_D1_OVERLOADED: 'sources.d1Overloaded',
  SOURCE_SCHEMA: 'sources.schema',
  SOURCE_UNAVAILABLE: 'sources.unavailable',
  SOURCE_CHANGED: 'sources.changed',
  SOURCE_BUSY: 'sources.busy',
  INVALID_SOURCE: 'sources.invalid',
  SOURCE_DUPLICATE: 'sources.duplicate',
  SOURCE_CONFIG: 'sources.config',
  SOURCE_SAVE: 'sources.saveError',
};

export function sourceError(code: string) {
  return Object.hasOwn(errors, code) ? errors[code] : undefined;
}

export function connectionError(error: unknown, t: TFunction, isLocal: boolean) {
  if (!isLocal && error instanceof ApiError && error.code === 'SOURCE_D1_ERROR' && error.message) {
    return error.message;
  }
  const code = error instanceof ApiError ? error.code : '';
  if (isLocal && code === 'SOURCE_SCHEMA') {
    return t('sources.localSchema');
  }
  const message = sourceError(code) ?? 'sources.unavailable';
  return t(isLocal && message === 'sources.unavailable' ? 'sources.localUnavailable' : message);
}
