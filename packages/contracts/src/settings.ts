import { z } from 'zod';

export const settingsPath = '/api/v1/settings';
export const colorTheme = 'workspace.appearance.default.color-theme';
export const interfaceFont = 'workspace.appearance.typography.interface-font';
export const monoFont = 'workspace.appearance.typography.mono-font';
export const settingKey = z.enum([colorTheme, interfaceFont, monoFont]);
export type SettingKey = z.infer<typeof settingKey>;

export const definitions = {
  [colorTheme]: { choices: ['system', 'light', 'dark'], defaultValue: 'system' },
  [interfaceFont]: { choices: ['system', 'serif', 'mono'], defaultValue: 'system' },
  [monoFont]: { choices: ['system', 'jetbrains-mono', 'ibm-plex-mono'], defaultValue: 'system' },
} as const satisfies Record<SettingKey, { choices: readonly string[]; defaultValue: string }>;

export function settingAddress(key: SettingKey) {
  const [module, panel, card, row] = key.split('.', 4);
  return { module, panel, card, row };
}

export const settingValue = z.strictObject({ value: z.string() });
export const settingChange = z.strictObject({ key: settingKey, value: z.string() }).refine(
  ({ key, value }) => {
    const choices: readonly string[] = definitions[key].choices;
    return choices.includes(value);
  },
  { error: 'Invalid value for this setting' },
);
export type SettingChange = z.infer<typeof settingChange>;
export const settingResponse = settingChange.safeExtend({ updatedAt: z.number().int().nullable() });
export type Setting = z.infer<typeof settingResponse>;
export const settingsResponse = z.array(settingResponse);
