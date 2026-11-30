import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva('relative w-full rounded-md border px-4 py-3 text-sm', {
  variants: {
    variant: {
      default: 'border-border bg-card text-foreground',
      destructive: 'border-destructive/50 bg-destructive/5 text-destructive',
      warning: 'border-warning/50 bg-warning/5 text-foreground',
    },
  },
  defaultVariants: { variant: 'default' },
});

/** role="alert" pour les erreurs annoncées immédiatement ; role="status" pour les confirmations. */
function Alert({ className, variant, role, ...props }: React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>) {
  return <div role={role ?? (variant === 'destructive' ? 'alert' : 'status')} className={cn(alertVariants({ variant }), className)} {...props} />;
}

export { Alert };
