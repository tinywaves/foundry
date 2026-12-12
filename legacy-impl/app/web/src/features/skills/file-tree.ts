import type { SkillFileNode } from '@dhzh/foundry-shared';

export function findSkillFile(files: SkillFileNode[], path: string): SkillFileNode | undefined {
  for (const file of files) {
    if (file.path === path) {
      return file;
    }
    if (!file.children) {
      continue;
    }
    const child = findSkillFile(file.children, path);
    if (child) {
      return child;
    }
  }
}

export function changeSkillFiles(files: SkillFileNode[], path: string, change: (file: SkillFileNode) => SkillFileNode | null): SkillFileNode[] {
  return files.flatMap((file): SkillFileNode[] => {
    if (file.path === path) {
      const next = change(file);
      return next ? [next] : [];
    }
    return file.children ? [{ ...file, children: changeSkillFiles(file.children, path, change) }] : [file];
  });
}

export function addSkillEntry(files: SkillFileNode[], parent: string, entry: SkillFileNode): SkillFileNode[] {
  return parent ? changeSkillFiles(files, parent, (file) => (file.children ? { ...file, children: [...file.children, entry] } : file)) : [...files, entry];
}
