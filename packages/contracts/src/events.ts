import { z } from 'zod';
import { providerId } from './providers';
import { settingKey } from './settings';

export const eventsPath = '/api/v1/events';
export const settingsEvent = z.object({ type: z.literal('settings.changed'), key: settingKey });
export type SettingsEvent = z.infer<typeof settingsEvent>;
export const providersEvent = z.object({ type: z.literal('providers.changed'), id: providerId });
export const serverEvent = z.discriminatedUnion('type', [
  settingsEvent,
  z.strictObject({ type: z.literal('sources.changed'), reload: z.boolean() }),
  providersEvent,
  z.strictObject({ type: z.literal('backup.restored') }),
]);
export type ServerEvent = z.infer<typeof serverEvent>;
