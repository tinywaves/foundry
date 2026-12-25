import { Activity, useState } from 'react';
import type { ReactNode } from 'react';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { minimumWindowWidth } from '../../../../window-size';
import { WindowTooSmall } from './window-too-small';

export function WindowGuard({ children }: { children: ReactNode }) {
  const hasEnoughWidth = useMediaQuery(`(min-width: ${minimumWindowWidth}px)`);
  // Skip the desktop tree on small initial loads, then preserve drafts across resizes.
  const [hasOpened, setHasOpened] = useState(hasEnoughWidth);
  if (hasEnoughWidth && !hasOpened) {
    setHasOpened(true);
  }
  return (
    <>
      {!hasEnoughWidth && <WindowTooSmall />}
      {hasOpened && (
        <Activity mode={hasEnoughWidth ? 'visible' : 'hidden'}>
          {children}
        </Activity>
      )}
    </>
  );
}
