import type { monospaceFont } from '@foundry/contracts';
import { interfaceFont } from '@foundry/contracts';

export function fontFamily(key: typeof interfaceFont | typeof monospaceFont, name: string) {
  const fallback = key === interfaceFont ? 'system-ui, sans-serif' : 'ui-monospace, monospace';
  return name === 'system' ? fallback : `${JSON.stringify(name)}, ${fallback}`;
}
