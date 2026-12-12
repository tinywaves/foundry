export const BUNDLED_SKILL_TARGETS = ['agents', 'claude'] as const;
export type BundledSkillTarget = (typeof BUNDLED_SKILL_TARGETS)[number];

export const BUNDLED_SKILL_STATUSES = ['missing', 'outdated', 'current'] as const;
export type BundledSkillStatus = (typeof BUNDLED_SKILL_STATUSES)[number];

export interface BundledSkillCopyInput {
  targets: BundledSkillTarget[];
}

export interface BundledSkillTargetInfo {
  target: BundledSkillTarget;
  destination: string;
}

export interface BundledSkillTargetsResult {
  targets: BundledSkillTargetInfo[];
}

export interface BundledSkillCopyResult {
  installed: BundledSkillTargetInfo[];
}

export interface BundledSkillTargetStatus extends BundledSkillTargetInfo {
  status: BundledSkillStatus;
}

export interface BundledSkillStatusResult {
  version: string;
  targets: BundledSkillTargetStatus[];
}
