import { z } from 'zod';

export const settingsPath = '/api/v1/settings';
export const colorTheme = 'workspace.appearance.default.color-theme';
export const interfaceFont = 'workspace.appearance.typography.interface-font';
export const monospaceFont = 'workspace.appearance.typography.monospace-font';
export const settingKey = z.enum([colorTheme, interfaceFont, monospaceFont]);
export type SettingKey = z.infer<typeof settingKey>;

const fontSetting = { source: 'fonts', defaultValue: 'system' } as const;
export const definitions = {
  [colorTheme]: { choices: ['system', 'light', 'dark'], defaultValue: 'system' },
  [interfaceFont]: fontSetting,
  [monospaceFont]: fontSetting,
} as const satisfies Record<SettingKey, typeof fontSetting | {
  choices: readonly string[];
  defaultValue: string;
}>;

const fontFamily = z.string()
  .min(1)
  .refine((name) => name.trim() === name && !(/[\r\n]/).test(name));
export const fontsResponse = z.array(fontFamily);

export function settingAddress(key: SettingKey) {
  const [module, panel, card, row] = key.split('.', 4);
  return { module, panel, card, row };
}

export const settingValue = z.strictObject({ value: z.string() });
export const settingChange = z.strictObject({ key: settingKey, value: z.string() }).refine(
  ({ key, value }) => {
    const definition = definitions[key];
    return 'choices' in definition
      ? definition.choices.some((choice) => choice === value)
      : fontFamily.safeParse(value).success;
  },
  { error: 'Invalid value for this setting' },
);
export type SettingChange = z.infer<typeof settingChange>;
export const settingResponse = settingChange.safeExtend({ updatedAt: z.number().int().nullable() });
export type Setting = z.infer<typeof settingResponse>;
export const settingsResponse = z.array(settingResponse);
