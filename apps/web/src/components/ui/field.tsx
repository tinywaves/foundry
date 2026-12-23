import { Field as FieldPrimitive } from '@base-ui/react/field';
import type { ReactNode } from 'react';

export function Field({ label, required, error, children }: {
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <FieldPrimitive.Root
      data-slot="field"
      invalid={Boolean(error)}
      className="flex min-w-0 flex-col gap-1.5"
    >
      <FieldPrimitive.Label
        data-slot="field-label"
        className="flex items-center gap-1 text-xs font-medium select-none"
      >
        {label}
        {required && <span aria-hidden="true" className="text-destructive">*</span>}
      </FieldPrimitive.Label>
      {children}
      {error && (
        <FieldPrimitive.Error
          match
          data-slot="field-error"
          className="text-xs text-destructive"
        >
          {error}
        </FieldPrimitive.Error>
      )}
    </FieldPrimitive.Root>
  );
}
