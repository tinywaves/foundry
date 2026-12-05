import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { defineCommand } from 'citty';

import { parseSaveSkillFilesInput, SkillInputError } from '../../features/skills/contracts';
import { STORAGE_DIRECTORIES } from '../../storage/directories';
import {
  CliInputError,
  parseCommaSeparated,
  runCliAction,
  runCliBatch,
} from '../shared';

const skillArgument = {
  type: 'positional',
  description: 'Current skill name',
  required: true,
} as const;

const manual = defineCommand({
  meta: {
    name: 'manual',
    description: `Create skill metadata with an empty Markdown body in ~/.foundry/${STORAGE_DIRECTORIES.skills}/<name>/SKILL.md`,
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

const local = defineCommand({
  meta: {
    name: 'local',
    description: 'Import one local skill folder or .skill/.zip archive; discover skills only at the source root or its immediate child folders',
  },
  args: {
    path: {
      type: 'positional',
      description: 'One folder or .skill/.zip file. Root SKILL.md takes priority; otherwise only immediate child folders are checked. Relative paths resolve from the current directory. Metadata name determines the destination; existing names are never overwritten. Prints { imported, skipped } as JSON.',
      required: true,
    },
  },
  run({ args }) {
    return runCliAction(({ skillsService }) => skillsService.importLocal({ path: path.resolve(args.path) }));
  },
});

const url = defineCommand({
  meta: { name: 'url', description: 'Download and import a .skill/.zip archive or a raw SKILL.md over HTTP(S)' },
  args: {
    url: {
      type: 'positional',
      description: 'Direct HTTP(S) file URL. SKILL.md imports only that file; archives follow local import rules. Metadata name determines the destination; existing names are never overwritten. Prints { imported, skipped } as JSON.',
      required: true,
    },
  },
  run({ args }) {
    return runCliAction(({ skillsService }) => skillsService.importUrl({ url: args.url }));
  },
});

export const skillsCommand = defineCommand({
  meta: { name: 'skills', description: 'Manage skills in the Foundry library' },
  subCommands: {
    list: defineCommand({
      meta: { name: 'list', description: 'List all skill names and descriptions as JSON' },
      run() {
        return runCliAction(({ skillsService }) => skillsService.list().map(({ name, description }) => ({ name, description })));
      },
    }),
    get: defineCommand({
      meta: { name: 'get', description: 'Read skill metadata and the complete nested files tree as JSON' },
      args: { skill: skillArgument },
      run({ args }) {
        return runCliAction(({ skillsService }) => skillsService.detail(args.skill));
      },
    }),
    save: defineCommand({
      meta: { name: 'save', description: 'Replace the complete skill files tree; omitted entries are deleted and file contents are saved verbatim' },
      args: {
        skill: skillArgument,
        file: {
          type: 'string',
          description: 'JSON file containing { files }, or - for stdin. Accepts get output; only files is applied. SKILL.md is required; its content includes valid YAML frontmatter. Null content preserves existing opaque files.',
          valueHint: 'path|-',
          required: true,
        },
      },
      run({ args }) {
        return runCliAction(({ skillsService }) => {
          if (args.file === '-' && process.stdin.isTTY) {
            throw new SkillInputError('Pipe JSON to stdin or provide a JSON file with --file');
          }
          const text = readFileSync(args.file === '-' ? 0 : path.resolve(args.file), 'utf8');
          let value: unknown;
          try {
            value = JSON.parse(text);
          } catch {
            throw new SkillInputError('Skill files input must be valid JSON');
          }
          const input = parseSaveSkillFilesInput(value);
          return skillsService.saveFiles(args.skill, input.files);
        });
      },
    }),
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
    batch: defineCommand({
      meta: { name: 'batch', description: 'Apply an operation to multiple skills in the Foundry library' },
      subCommands: {
        delete: defineCommand({
          meta: { name: 'delete', description: 'Delete multiple skills and their files, and unlink matching registered agent entries' },
          args: {
            skills: {
              type: 'string',
              alias: 'skill',
              description: 'Comma-separated skill names to permanently delete',
              valueHint: 'a,b',
              required: false,
            },
            all: {
              type: 'boolean',
              description: 'Delete every skill in the Foundry library',
              required: false,
            },
          },
          run({ args }) {
            return runCliAction(({ skillsService }) => {
              if (args.all && args.skills !== undefined) {
                throw new CliInputError('BATCH_SELECTION_INVALID', 'Use either --skills or --all');
              }
              let names: string[];
              if (args.all) {
                names = skillsService.list().map(({ name }) => name);
              } else if (args.skills === undefined) {
                throw new CliInputError('BATCH_SELECTION_INVALID', 'Provide --skills or --all');
              } else {
                names = parseCommaSeparated(args.skills, 'skill name');
              }
              return runCliBatch(names.map((name) => ({
                name,
                run: () => skillsService.delete(name),
              })));
            });
          },
        }),
      },
    }),
    create: defineCommand({
      meta: { name: 'create', description: 'Create a skill using the selected source' },
      subCommands: { manual, local, url },
    }),
  },
});
