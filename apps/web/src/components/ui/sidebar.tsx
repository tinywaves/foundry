import { useRender } from '@base-ui/react/use-render';
import SidebarLeftIcon from '@hugeicons/core-free-icons/SidebarLeftIcon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMemo, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { SidebarContext, useSidebar } from '#hooks/use-sidebar';
import type { SidebarState } from '#hooks/use-sidebar';
import { cn } from '#lib/utils';
import { Button } from './button';
import { TooltipProvider } from './tooltip';

// Desktop subset of shadcn's sidebar. Foundry owns shortcuts and keeps state local to each window.
export function SidebarProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SidebarState>('expanded');
  const value = useMemo(() => ({
    state,
    toggleSidebar: () => setState((current) => (current === 'expanded' ? 'collapsed' : 'expanded')),
    setPreview: (isPreview: boolean) => setState((current) => {
      if (current === 'expanded') {
        return current;
      }
      return isPreview ? 'preview' : 'collapsed';
    }),
  }), [state]);

  return (
    <SidebarContext value={value}>
      <TooltipProvider delay={350}>
        <div
          data-slot="sidebar-wrapper"
          data-state={state}
          className="
            relative flex h-dvh w-full overflow-hidden bg-background
            text-foreground
          "
        >
          {children}
        </div>
      </TooltipProvider>
    </SidebarContext>
  );
}

export function Sidebar({ className, ...props }: ComponentProps<'nav'>) {
  const { state } = useSidebar();
  return (
    <nav
      data-slot="sidebar"
      data-state={state}
      className={cn(
        `
          shadcn relative flex h-full shrink-0 flex-col border-r
          border-sidebar-border bg-sidebar text-sidebar-foreground
        `,
        state === 'collapsed' && 'hidden',
        state === 'preview' && 'absolute inset-y-0 left-0 z-20 shadow-xl',
        className,
      )}
      {...props}
    />
  );
}

export function SidebarTrigger({ className, ...props }: ComponentProps<'button'>) {
  const { state, toggleSidebar } = useSidebar();
  return (
    <Button
      data-slot="sidebar-trigger"
      type="button"
      variant="ghost"
      size="icon-lg"
      aria-expanded={state === 'expanded'}
      onClick={toggleSidebar}
      className={cn(`
        shrink-0
        aria-expanded:bg-transparent
        aria-expanded:hover:bg-accent
      `, className)}
      {...props}
    >
      <HugeiconsIcon icon={SidebarLeftIcon} strokeWidth={2} className="size-4" aria-hidden="true" />
    </Button>
  );
}

export function SidebarInset({ className, ...props }: ComponentProps<'main'>) {
  return (
    <main
      data-slot="sidebar-inset"
      className={cn('flex min-w-0 flex-1 flex-col bg-background outline-none', className)}
      {...props}
    />
  );
}

export function SidebarHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-header"
      className={cn('flex shrink-0 items-center px-2', className)}
      {...props}
    />
  );
}

export function SidebarFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-footer"
      className={cn('flex shrink-0 flex-col gap-2 p-2', className)}
      {...props}
    />
  );
}

export function SidebarContent({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-content"
      className={cn('flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto', className)}
      {...props}
    />
  );
}

export function SidebarGroup({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-group"
      className={cn('relative flex min-w-0 flex-col px-2 py-1', className)}
      {...props}
    />
  );
}

export function SidebarGroupLabel({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-group-label"
      className={cn(`
        flex h-7 items-center px-2 text-xs font-medium text-muted-foreground
      `, className)}
      {...props}
    />
  );
}

export function SidebarMenu({ className, ...props }: ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="sidebar-menu"
      className={cn('flex min-w-0 flex-col gap-px', className)}
      {...props}
    />
  );
}

export function SidebarMenuItem(props: ComponentProps<'li'>) {
  return <li data-slot="sidebar-menu-item" {...props} />;
}

const menuButton = `
  flex min-w-0 items-center gap-2 overflow-hidden rounded-md px-2 text-left text-sm
  text-sidebar-foreground outline-hidden ring-sidebar-ring
  hover:bg-sidebar-accent hover:text-sidebar-accent-foreground
  focus-visible:ring-2 active:bg-sidebar-accent
  data-active:bg-sidebar-accent data-active:font-medium data-active:text-sidebar-accent-foreground
  [&_svg]:size-4 [&_svg]:shrink-0 [&>span]:truncate
`;

export function SidebarMenuButton({ render, className, isActive, ...props }: useRender.ComponentProps<'button'> & {
  isActive?: boolean;
}) {
  return useRender({
    defaultTagName: 'button',
    render,
    props: {
      ...props,
      className: cn(menuButton, 'h-8 w-full', className),
    },
    state: { slot: 'sidebar-menu-button', active: isActive },
  });
}

export function SidebarMenuSub({ className, ...props }: ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="sidebar-menu-sub"
      className={cn(`
        my-0.5 ml-4 flex min-w-0 flex-col gap-0.5 border-l border-sidebar-border
        pl-2
      `, className)}
      {...props}
    />
  );
}

export function SidebarMenuSubButton({ render, className, isActive, ...props }: useRender.ComponentProps<'a'> & {
  isActive?: boolean;
}) {
  return useRender({
    defaultTagName: 'a',
    render,
    props: {
      ...props,
      className: cn(menuButton, 'h-7', className),
    },
    state: { slot: 'sidebar-menu-sub-button', active: isActive },
  });
}
