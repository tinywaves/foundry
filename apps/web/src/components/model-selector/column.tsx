import { Toolbar } from '@base-ui/react/toolbar';
import type { ReactNode } from 'react';
import { Button } from '#components/ui/button';

export function Column({ title, status, children, action }: {
  title: string;
  status?: ReactNode;
  action?: ReactNode;
  children?: ReactNode[] | false;
}) {
  return (
    <div
      className="
        min-w-0 flex-1 p-1
        first:w-56 first:flex-none
      "
    >
      <div
        className="
          flex h-7 items-center gap-1 px-2 font-medium text-muted-foreground
        "
      >
        <span>{title}</span>
        {action}
      </div>
      {status}
      {children && (
        <Toolbar.Root
          orientation="vertical"
          aria-label={title}
          className="
            flex max-h-[min(16rem,40dvh)] flex-col overflow-y-auto
            overscroll-contain
          "
        >
          {children}
        </Toolbar.Root>
      )}
    </div>
  );
}

export function Option({ selected, onClick, children }: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Toolbar.Button
      render={<Button variant="ghost" />}
      aria-pressed={selected}
      onClick={onClick}
      className="
        h-auto min-h-7 justify-start gap-2 py-1 text-left font-normal
        focus-visible:bg-accent focus-visible:ring-inset
        aria-pressed:bg-accent
      "
    >
      {children}
    </Toolbar.Button>
  );
}
