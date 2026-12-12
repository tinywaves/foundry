import {
  LANGUAGE_MODES,
  THEME_MODES,
  TIME_FORMATS,
  TIME_ZONES,
} from '@dhzh/foundry-shared';
import type {
  FoundrySettings,
  PublicSettings,
  SettingsPatch,
} from '@dhzh/foundry-shared';

export const DEFAULT_SETTINGS: FoundrySettings = {
  workspace: {
    'appearance': { 'color-theme': 'system' },
    'language-region': {
      'language': 'system',
      'time-format': 'YYYY-MM-DD HH:mm:ss',
      'time-zone': 'America/Los_Angeles',
    },
  },
};

export function normalizeSettings(value: unknown): FoundrySettings {
  const root = isRecord(value) ? value : {};
  const workspace = isRecord(root.workspace) ? root.workspace : {};
  const appearance = isRecord(workspace.appearance) ? workspace.appearance : {};
  const languageRegion = isRecord(workspace['language-region'])
    ? workspace['language-region']
    : {};

  return {
    workspace: {
      'appearance': {
        'color-theme': readEnum(
          appearance['color-theme'],
          THEME_MODES,
          DEFAULT_SETTINGS.workspace.appearance['color-theme'],
        ),
      },
      'language-region': {
        'language': readEnum(
          languageRegion.language,
          LANGUAGE_MODES,
          DEFAULT_SETTINGS.workspace['language-region'].language,
        ),
        'time-format': readEnum(
          languageRegion['time-format'],
          TIME_FORMATS,
          DEFAULT_SETTINGS.workspace['language-region']['time-format'],
        ),
        'time-zone': readEnum(
          languageRegion['time-zone'],
          TIME_ZONES,
          DEFAULT_SETTINGS.workspace['language-region']['time-zone'],
        ),
      },
    },
  };
}

export function parseSettingsPatch(value: unknown): SettingsPatch {
  if (!isRecord(value)) {
    throw new SettingsInputError('Settings patch must be an object');
  }

  const patch: SettingsPatch = {};

  if ('theme' in value) {
    patch.theme = readRequiredEnum(value.theme, THEME_MODES, 'theme');
  }
  if ('language' in value) {
    patch.language = readRequiredEnum(value.language, LANGUAGE_MODES, 'language');
  }
  if ('timeFormat' in value) {
    patch.timeFormat = readRequiredEnum(value.timeFormat, TIME_FORMATS, 'timeFormat');
  }
  if ('timezone' in value) {
    patch.timezone = readRequiredEnum(value.timezone, TIME_ZONES, 'timezone');
  }

  return patch;
}

export function applySettingsPatch(
  settings: FoundrySettings,
  patch: SettingsPatch,
): FoundrySettings {
  return {
    workspace: {
      'appearance': {
        'color-theme': patch.theme ?? settings.workspace.appearance['color-theme'],
      },
      'language-region': {
        'language': patch.language ?? settings.workspace['language-region'].language,
        'time-format': patch.timeFormat
          ?? settings.workspace['language-region']['time-format'],
        'time-zone': patch.timezone
          ?? settings.workspace['language-region']['time-zone'],
      },
    },
  };
}

export function toPublicSettings(settings: FoundrySettings): PublicSettings {
  return { workspace: settings.workspace };
}

export class SettingsInputError extends Error {
  readonly code = 'INVALID_SETTINGS_INPUT';

  constructor(message: string) {
    super(message);
    this.name = 'SettingsInputError';
  }
}

function readEnum<const T extends readonly string[]>(
  value: unknown,
  options: T,
  fallback: T[number],
): T[number] {
  return typeof value === 'string' && options.includes(value)
    ? value
    : fallback;
}

function readRequiredEnum<const T extends readonly string[]>(
  value: unknown,
  options: T,
  field: string,
): T[number] {
  if (typeof value !== 'string' || !options.includes(value)) {
    throw new SettingsInputError(`Invalid ${field}`);
  }

  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
