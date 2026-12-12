import { z } from 'zod';
import { settingKey } from './settings';

export const eventsPath = '/api/v1/events';
export const settingsEvent = z.object({ type: z.literal('settings.changed'), key: settingKey });
export type SettingsEvent = z.infer<typeof settingsEvent>;
