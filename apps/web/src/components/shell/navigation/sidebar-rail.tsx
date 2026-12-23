import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

export const minimumSidebarWidth = 220;
const maximumSidebarWidth = 420;

export function SidebarRail({ width, onResize }: { width: number; onResize: (width: number) => void }) {
  const { t } = useTranslation();
  const offsetRef = useRef(0);
  function resize(next: number) {
    onResize(Math.max(minimumSidebarWidth, Math.min(next, maximumSidebarWidth)));
  }
  return (
    <div
      data-slot="sidebar-rail"
      role="separator"
      aria-label={t('shell.navigation.resizeSidebar')}
      aria-controls="app-sidebar"
      aria-orientation="vertical"
      aria-valuemin={minimumSidebarWidth}
      aria-valuemax={maximumSidebarWidth}
      aria-valuenow={width}
      tabIndex={0}
      className="
        absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize touch-none
        outline-hidden select-none
        after:absolute after:inset-y-0 after:left-1/2 after:w-px
        hover:after:bg-sidebar-ring
        focus-visible:after:bg-sidebar-foreground
        active:after:bg-sidebar-foreground
      "
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return;
        }

        event.currentTarget.setPointerCapture(event.pointerId);
        offsetRef.current = event.clientX - width;
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          resize(event.clientX - offsetRef.current);
        }
      }}
      onKeyDown={(event) => {
        const steps: Partial<Record<string, number>> = {
          ArrowLeft: width - 10,
          ArrowRight: width + 10,
          Home: minimumSidebarWidth,
          End: maximumSidebarWidth,
        };
        const next = steps[event.key];
        if (typeof next !== 'number') {
          return;
        }
        event.preventDefault();
        resize(next);
      }}
    />
  );
}
