import { defineCommand } from 'citty';

import { runCliAction } from '../shared';

const manual = defineCommand({
  meta: {
    name: 'manual',
    description: 'Create skill metadata with an empty Markdown body in ~/.foundry/skill/<name>/SKILL.md',
  },
  args: {
    name: {
      type: 'string',
      description: 'Unique name: 1–64 Unicode letters or digits, lowercase where applicable, with single hyphens between words',
      valueHint: 'hello',
      required: true,
    },
    description: {
      type: 'string',
      description: 'When an agent should use this skill (1–1024 characters)',
      valueHint: 'text',
      required: true,
    },
  },
  run({ args }) {
    return runCliAction(({ skillsService }) => skillsService.create({
      name: args.name,
      description: args.description,
    }));
  },
});

export const skillsCommand = defineCommand({
  meta: { name: 'skills', description: 'Manage skills in the Foundry library' },
  subCommands: {
    edit: defineCommand({
      meta: { name: 'edit', description: 'Update skill metadata and refresh links in assigned agent skill directories' },
      args: {
        skill: { type: 'positional', description: 'Current skill name', required: true },
        name: { type: 'string', description: 'New unique skill name', required: true },
        description: { type: 'string', description: 'New description (1–1024 characters)', required: true },
      },
      run({ args }) {
        return runCliAction(({ skillsService }) => skillsService.update(args.skill, {
          name: args.name,
          description: args.description,
        }));
      },
    }),
    delete: defineCommand({
      meta: { name: 'delete', description: 'Delete a skill and its files, and unlink matching registered agent entries' },
      args: {
        skill: { type: 'positional', description: 'Skill name to permanently delete', required: true },
      },
      run({ args }) {
        return runCliAction(({ skillsService }) => skillsService.delete(args.skill));
      },
    }),
    create: defineCommand({
      meta: { name: 'create', description: 'Create a skill using the selected source' },
      subCommands: { manual },
    }),
  },
});
