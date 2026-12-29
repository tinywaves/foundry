import type { IconSvgElement } from '@hugeicons/react';
import { ListState } from './list-state';
import type { ListStateProps } from './list-state';

export function Empty(props: ListStateProps & { icon: IconSvgElement }) {
  return <ListState {...props} />;
}
