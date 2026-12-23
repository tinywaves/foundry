import type { ReactNode } from 'react';

type PageLayoutProps = {
  children?: ReactNode;
  toolbar?: {
    left?: ReactNode;
    right?: ReactNode;
  };
};

export function PageLayout({ children, toolbar }: PageLayoutProps) {
  return (
    <>
      <header
        data-slot="page-toolbar"
        className="flex h-(--titlebar-height) shrink-0 items-center gap-2 px-3"
      >
        <div className="min-w-0 flex-1">{toolbar?.left}</div>
        {toolbar?.right}
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-3 py-2">
        {children}
      </div>
    </>
  );
}
