import type { Plugin } from 'vite';

import { agentRegistry } from '../../../src/agents/registry';

const moduleId = 'virtual:agent-icons';
const resolvedId = `\0${moduleId}`;

/**
Bundle only registered brands, without a second hand-maintained Web registry.
*/
export function agentIconsPlugin(): Plugin {
  return {
    name: 'foundry-agent-icons',
    resolveId(id) {
      return id === moduleId ? resolvedId : undefined;
    },
    load(id) {
      if (id !== resolvedId) {
        return;
      }
      const icons = new Map(agentRegistry.list().map(({ icon }) => [icon.name, icon]));
      const imports: string[] = [];
      const entries: string[] = [];
      for (const icon of icons.values()) {
        const index = imports.length;
        const source = `@lobehub/icons-static-svg/icons/${icon.asset ?? icon.name}.svg?url`;
        const monochromeSource = `@lobehub/icons-static-svg/icons/${icon.name}.svg?raw`;
        imports.push(
          `import icon${index} from ${JSON.stringify(source)};`,
          `import monochrome${index} from ${JSON.stringify(monochromeSource)};`,
        );
        entries.push(`${JSON.stringify(icon.name)}: { src: icon${index}, monochromeSvg: monochrome${index}, invertInDark: ${Boolean(icon.invertInDark)} }`);
      }
      return `${imports.join('\n')}\nexport default { ${entries.join(',\n')} };`;
    },
  };
}
