import { z } from 'zod';
import { version } from '../../../package.json';
import { providerId } from './providers';

export const settingsPath = '/api/v1/settings';
export const colorTheme = 'workspace.appearance.default.color-theme';
export const interfaceFont = 'workspace.appearance.typography.interface-font';
export const monospaceFont = 'workspace.appearance.typography.monospace-font';
export const inAppEnabled = 'workspace.notifications.in-app.enabled';
export const inAppPosition = 'workspace.notifications.in-app.position';
export const inAppDuration = 'workspace.notifications.in-app.duration';
export const desktopEnabled = 'workspace.notifications.desktop.enabled';
export const desktopWhen = 'workspace.notifications.desktop.when';
export const desktopSound = 'workspace.notifications.desktop.sound';
export const desktopPreview = 'workspace.notifications.desktop.message-preview';
export const toggleSidebarShortcut = 'workspace.keyboard-shortcuts.default.toggle-sidebar';
export const language = 'workspace.language-region.language.language';
export const timeZone = 'workspace.language-region.region.time-zone';
export const timeFormat = 'workspace.language-region.region.time-format';
export const betaUpdates = 'workspace.advanced.software-update.include-beta';
export const systemProxy = 'workspace.advanced.network.use-system-proxy';
export const sitesModel = 'features.library.sites.model';
export const settingKey = z.enum([
  colorTheme,
  interfaceFont,
  monospaceFont,
  inAppEnabled,
  inAppPosition,
  inAppDuration,
  desktopEnabled,
  desktopWhen,
  desktopSound,
  desktopPreview,
  toggleSidebarShortcut,
  language,
  timeZone,
  timeFormat,
  betaUpdates,
  systemProxy,
  sitesModel,
]);
export type SettingKey = z.infer<typeof settingKey>;

// Keep common browser, window and editing shortcuts available on both platforms.
const shortcutPattern = /^(?:off|mod\+(?!(?:[0-9acfhl-tvwxz]|shift\+[nprtw])$)(?:alt\+)?(?:(?:shift\+)?[a-z0-9]|[,./]))$/;
const shortcutSetting = {
  pattern: shortcutPattern.source,
  description: 'Use off or mod+ with optional alt+ then shift+ and a non-reserved letter, digit, comma, period or slash.',
} as const;
const fontSetting = { source: 'fonts', defaultValue: 'system' } as const;
const modelPattern = /^(?:none|[\da-fA-F-]{36}:\S(?:[\s\S]*\S)?)$/;
const modelSetting = {
  source: 'provider-models',
  defaultValue: 'none',
  pattern: modelPattern.source,
  description: 'Use none or <provider-id>:<model-id> from foundry providers list and foundry providers models <id>.',
} as const;

export function parseModelSelection(value: string) {
  if (value === modelSetting.defaultValue) {
    return null;
  }
  const separator = value.indexOf(':');
  return { providerId: value.slice(0, separator), modelId: value.slice(separator + 1) };
}

const enabled = { choices: ['on', 'off'], defaultValue: 'on' } as const;
const disabled = { ...enabled, defaultValue: 'off' } as const;
export const definitions = {
  [colorTheme]: { choices: ['system', 'light', 'dark'], defaultValue: 'system' },
  [interfaceFont]: fontSetting,
  [monospaceFont]: fontSetting,
  [inAppEnabled]: enabled,
  [inAppPosition]: {
    choices: ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'],
    defaultValue: 'top-center',
  },
  [inAppDuration]: { choices: ['3', '5', '10', 'manual'], defaultValue: '3' },
  [desktopEnabled]: disabled,
  [desktopWhen]: { choices: ['always', 'unfocused'], defaultValue: 'unfocused' },
  [desktopSound]: disabled,
  [desktopPreview]: enabled,
  [toggleSidebarShortcut]: { ...shortcutSetting, defaultValue: 'mod+b' },
  [language]: { choices: ['system', 'zh-Hans', 'zh-Hant', 'en', 'ja', 'ko'], defaultValue: 'system' },
  [timeZone]: {
    choices: [
      'system',
      'America/Los_Angeles',
      'America/New_York',
      'Asia/Shanghai',
      'Asia/Singapore',
      'Asia/Taipei',
      'Asia/Tokyo',
      'UTC',
    ],
    defaultValue: 'system',
  },
  [timeFormat]: {
    choices: [
      'YYYY-MM-DD HH:mm:ss',
      'YYYY-MM-DD',
      'YYYY/MM/DD HH:mm:ss',
      'DD/MM/YYYY HH:mm:ss',
      'MM/DD/YYYY hh:mm:ss A',
      'HH:mm:ss',
    ],
    defaultValue: 'YYYY-MM-DD HH:mm:ss',
  },
  [betaUpdates]: version.includes('-beta.') ? enabled : disabled,
  [systemProxy]: disabled,
  [sitesModel]: modelSetting,
} as const satisfies Record<SettingKey, { defaultValue: string } & (
  typeof fontSetting | typeof modelSetting | typeof shortcutSetting | { choices: readonly string[] }
)>;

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
    if (key === sitesModel) {
      const selection = parseModelSelection(value);
      return !selection || (modelPattern.test(value) && providerId.safeParse(selection.providerId).success);
    }
    const definition = definitions[key];
    if ('pattern' in definition) {
      return shortcutPattern.test(value);
    }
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
