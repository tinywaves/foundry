import type { SettingsPatch, SettingsPayload } from '@dhzh/foundry-shared';

import type { FoundryStorage } from '../../storage/index';
import { getFoundryHomePath } from '../../storage/paths';
import { readSettings, updateSettings } from './repository';

export class SettingsService {
  constructor(
    private readonly storage: FoundryStorage,
    private readonly configFolder = getFoundryHomePath(),
  ) {}

  read(): SettingsPayload {
    return {
      ...readSettings(this.storage),
      configFolder: this.configFolder,
    };
  }

  update(patch: SettingsPatch): SettingsPayload {
    return {
      ...updateSettings(patch, this.storage),
      configFolder: this.configFolder,
    };
  }
}
