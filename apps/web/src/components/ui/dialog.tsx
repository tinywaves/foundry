import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import Cancel01Icon from '@hugeicons/core-free-icons/Cancel01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import type { ComponentProps } from 'react';
import { Button } from '#components/ui/button';
import { cn } from '#lib/utils';

const Dialog = DialogPrimitive.Root;

function DialogContent({ className, children, closeLabel, closeDisabled, ...props }: DialogPrimitive.Popup.Props & {
  closeLabel: string;
  closeDisabled?: boolean;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop
        data-slot="dialog-overlay"
        className="
          fixed inset-0 isolate z-50 bg-black/80 duration-100
          supports-backdrop-filter:backdrop-blur-xs
          motion-reduce:animate-none
          data-open:animate-in data-open:fade-in-0
          data-closed:animate-out data-closed:fade-out-0
        "
      />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          `
            shadcn fixed top-1/2 left-1/2 z-50 grid w-[calc(100%-2rem)] max-w-sm
            -translate-1/2 gap-4 rounded-xl bg-popover p-4 text-xs/relaxed
            text-popover-foreground ring-1 ring-foreground/10 duration-100
            outline-none
            motion-reduce:animate-none
            data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95
            data-closed:animate-out data-closed:fade-out-0
            data-closed:zoom-out-95
          `,
          className,
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          data-slot="dialog-close"
          aria-label={closeLabel}
          disabled={closeDisabled}
          render={<Button variant="ghost" className="absolute top-2 right-2" size="icon-sm" />}
        >
          <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} aria-hidden="true" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
}

function DialogHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="dialog-header" className={cn('flex flex-col gap-1', className)} {...props} />;
}

function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="dialog-footer" className={cn('flex justify-end gap-2', className)} {...props} />;
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('font-heading text-sm font-medium', className)}
      {...props}
    />
  );
}

export { Dialog, DialogContent, DialogHeader, DialogFooter, DialogTitle };
