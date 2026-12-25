import * as React from 'react';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { cn } from '#lib/utils';

import { Button } from '#components/ui/button';
import { HugeiconsIcon } from '@hugeicons/react';
import Tick02Icon from '@hugeicons/core-free-icons/Tick02Icon';
import Copy01Icon from '@hugeicons/core-free-icons/Copy01Icon';

const codeBlockVariants = cva(
  `
    group/code-block relative flex w-full min-w-0 flex-col overflow-hidden
    rounded-md text-sm
    has-[>[data-slot=code-block-content]:focus-visible]:ring-2
    has-[>[data-slot=code-block-content]:focus-visible]:ring-ring/30
    data-[size=sm]:text-xs
  `,
  {
    variants: {
      variant: {
        default:
          `
            border border-input text-foreground
            has-[>[data-slot=code-block-content]:focus-visible]:border-ring
            dark:bg-input/30
          `,
        destructive:
          `
            border border-destructive/30 text-destructive
            dark:border-destructive/40
          `,
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

function CodeBlock({
  className,
  variant = 'default',
  size = 'default',
  ...props
}: React.ComponentProps<'div'>
  & VariantProps<typeof codeBlockVariants> & { size?: 'default' | 'sm' }) {
  return (
    <div
      data-slot="code-block"
      data-variant={variant}
      data-size={size}
      className={cn(codeBlockVariants({ variant }), className)}
      {...props}
    />
  );
}

function CodeBlockHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="code-block-header"
      className={cn(
        `
          flex min-w-0 shrink-0 items-center gap-2 px-3 pt-3
          text-muted-foreground
          group-data-[size=sm]/code-block:px-2
          group-data-[size=sm]/code-block:pt-2
          group-data-[variant=destructive]/code-block:text-destructive
          *:has-[>[data-slot=code-block-title]]:min-w-0
        `,
        className,
      )}
      {...props}
    />
  );
}

function CodeBlockTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="code-block-title"
      className={cn(
        `
          min-w-0 truncate font-sans text-xs font-medium text-foreground
          group-data-[variant=destructive]/code-block:text-destructive
          [&_svg]:pointer-events-none [&_svg]:inline-block [&_svg]:align-middle
          [&_svg:not([class*='size-'])]:size-3.5
          *:[svg]:me-1.5
        `,
        className,
      )}
      {...props}
    />
  );
}

function CodeBlockActions({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="code-block-actions"
      className={cn(
        `
          -my-1 ms-auto -me-1.5 flex shrink-0 items-center gap-1
          [[data-slot=code-block]>&]:absolute
          [[data-slot=code-block]>&]:inset-e-2 [[data-slot=code-block]>&]:top-2
          [[data-slot=code-block]>&]:z-10 [[data-slot=code-block]>&]:m-0
          [[data-slot=code-block]>&]:opacity-0
          [[data-slot=code-block]>&]:transition-opacity
          [[data-slot=code-block]>&]:group-focus-within/code-block:opacity-100
          [[data-slot=code-block]>&]:group-hover/code-block:opacity-100
          group-data-[size=sm]/code-block:[[data-slot=code-block]>&]:inset-e-1.5
          group-data-[size=sm]/code-block:[[data-slot=code-block]>&]:top-1.5
          [[data-slot=code-block]>&]:pointer-coarse:opacity-100
          [[data-slot=code-block]>&]:*:[button]:bg-background
          [[data-slot=code-block]>&]:*:[button]:ring-1
          [[data-slot=code-block]>&]:*:[button]:ring-foreground/10
        `,
        className,
      )}
      {...props}
    />
  );
}

function CodeBlockCopyButton({
  value,
  labels,
  variant = 'ghost',
  size = 'icon-xs',
  className,
  onClick,
  ...props
}: React.ComponentProps<typeof Button> & {
  value: string;
  labels: { copy: string; copied: string; failed: string };
}) {
  const [status, setStatus] = React.useState<'copy' | 'copied' | 'failed'>('copy');
  const isCopied = status === 'copied';

  React.useEffect(() => {
    if (status === 'copy') {
      return;
    }

    const timeout = setTimeout(() => setStatus('copy'), 2000);
    return () => clearTimeout(timeout);
  }, [status]);

  return (
    <>
      <Button
        data-slot="code-block-copy-button"
        data-copied={isCopied || undefined}
        variant={variant}
        size={size}
        aria-label={labels[status]}
        className={className}
        onClick={async (event) => {
          onClick?.(event);
          try {
            // eslint-disable-next-line n/no-unsupported-features/node-builtins -- The clipboard is a browser API.
            await navigator.clipboard.writeText(value);
            setStatus('copied');
          } catch {
            setStatus('failed');
          }
        }}
        {...props}
      >
        {isCopied
          ? (
              <HugeiconsIcon icon={Tick02Icon} strokeWidth={2} />
            )
          : (
              <HugeiconsIcon icon={Copy01Icon} strokeWidth={2} />
            )}
      </Button>
      <span
        aria-live="polite"
        className={status === 'failed'
          ? 'text-xs text-destructive'
          : 'sr-only'}
      >
        {status !== 'copy' && labels[status]}
      </span>
    </>
  );
}

function CodeBlockContent({
  className,
  children,
  style,
  wrap = false,
  lineNumbers = false,
  startLine = 1,
  ...props
}: React.ComponentProps<'pre'> & {
  wrap?: boolean;
  lineNumbers?: boolean;
  startLine?: number;
}) {
  return (
    <pre
      data-slot="code-block-content"
      data-wrap={wrap || undefined}
      data-numbered={lineNumbers || undefined}
      dir="ltr"
      tabIndex={0}
      style={{ counterReset: `line ${startLine - 1}`, ...style }}
      className={cn(
        `
          min-h-0 min-w-0 scroll-fade-x scrollbar-thin overflow-auto p-3
          text-start font-mono leading-relaxed outline-none
          group-has-data-[slot=code-block-footer]/code-block:pb-2
          group-has-data-[slot=code-block-header]/code-block:pt-2
          group-data-[size=sm]/code-block:p-2
          group-data-[size=sm]/code-block:group-has-data-[slot=code-block-header]/code-block:pt-1.5
          data-wrap:scroll-fade-y data-wrap:wrap-break-word
          data-wrap:whitespace-pre-wrap
        `,
        className,
      )}
      {...props}
    >
      <code
        data-slot="code-block-code"
        className="
          grid min-h-lh min-w-max content-start
          in-data-numbered:grid-cols-[auto_1fr]
          in-data-wrap:min-w-0
        "
      >
        {lineNumbers && typeof children === 'string'
          ? children
              .replace(/\n$/, '')
              .split('\n')
              .map((line, index) => (
                // eslint-disable-next-line @eslint-react/no-array-index-key -- Line numbers identify rows even when their contents repeat.
                <CodeBlockLine key={startLine + index}>{line}</CodeBlockLine>
              ))
          : children}
      </code>
    </pre>
  );
}

const codeBlockLineVariants = cva(
  `
    relative -mx-3 block min-h-lh px-3
    group-data-[size=sm]/code-block:-mx-2 group-data-[size=sm]/code-block:px-2
    before:min-w-6 before:text-end before:text-muted-foreground
    after:absolute after:inset-s-1 after:top-0 after:text-muted-foreground
    after:select-none
    in-data-numbered:col-span-2 in-data-numbered:grid
    in-data-numbered:grid-cols-subgrid in-data-numbered:gap-x-3
    in-data-numbered:[counter-increment:line]
    in-data-numbered:before:content-[counter(line)]
    in-data-numbered:before:select-none
    in-data-numbered:supports-[content:counter(line)/'']:before:content-[counter(line)/'']
  `,
  {
    variants: {
      variant: {
        default: '',
        added: `
          bg-muted
          after:content-['+']
        `,
        removed: `
          bg-destructive/10
          after:text-destructive after:content-['−']
        `,
        highlighted: 'bg-muted',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

function CodeBlockLine({
  className,
  variant = 'default',
  children,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof codeBlockLineVariants>) {
  // An empty line holds a newline so copying a selection keeps blank lines.
  const isEmpty
    = children === undefined
      || children === null
      || children === ''
      || (Array.isArray(children) && children.length === 0);

  return (
    <span
      data-slot="code-block-line"
      data-variant={variant}
      className={cn(codeBlockLineVariants({ variant }), className)}
      {...props}
    >
      <span data-slot="code-block-line-content" className="min-w-0">
        {isEmpty ? '\n' : children}
      </span>
    </span>
  );
}

function CodeBlockFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="code-block-footer"
      className={cn(
        `
          flex min-w-0 shrink-0 items-center gap-2 px-3 pb-3
          text-muted-foreground
          group-data-[size=sm]/code-block:px-2
          group-data-[size=sm]/code-block:pb-2
        `,
        className,
      )}
      {...props}
    />
  );
}

export {
  CodeBlock,
  CodeBlockHeader,
  CodeBlockTitle,
  CodeBlockActions,
  CodeBlockCopyButton,
  CodeBlockContent,
  CodeBlockLine,
  CodeBlockFooter,
};
