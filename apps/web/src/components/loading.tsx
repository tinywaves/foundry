import Loading02Icon from '@hugeicons/core-free-icons/Loading02Icon';
import { ListState } from './list-state';
import type { ListStateProps } from './list-state';

export function Loading(props: ListStateProps) {
  return <ListState {...props} icon={Loading02Icon} loading />;
}
