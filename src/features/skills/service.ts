import type { CreateSkillInput, Skill } from '@dhzh/foundry-shared';

import type { FoundryStorage } from '../../storage/store';
import { parseCreateSkillInput, SkillNotFoundError } from './contracts';
import { SkillsRepository } from './repository';

export class SkillsService {
  private readonly repository: SkillsRepository;

  constructor(storage: FoundryStorage) {
    this.repository = new SkillsRepository(storage);
  }

  create(input: CreateSkillInput): Skill {
    return this.repository.create(parseCreateSkillInput(input));
  }

  get(name: string): Skill {
    const skill = this.repository.get(name);
    if (!skill) {
      throw new SkillNotFoundError(name);
    }
    return skill;
  }

  list(): Skill[] {
    return this.repository.list();
  }
}
