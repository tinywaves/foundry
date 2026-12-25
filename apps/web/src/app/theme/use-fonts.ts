import { useLayoutEffect } from 'react';
import { interfaceFont, monospaceFont } from '@foundry/contracts';
import { fontFamily } from '#lib/font-family';
import { useSetting } from '../data/settings';

export function useFonts() {
  const face = useSetting(interfaceFont);
  const mono = useSetting(monospaceFont);
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.setProperty('--interface-font', fontFamily(interfaceFont, face));
    style.setProperty('--monospace-font', fontFamily(monospaceFont, mono));
    return () => {
      style.removeProperty('--interface-font');
      style.removeProperty('--monospace-font');
    };
  }, [face, mono]);
}
