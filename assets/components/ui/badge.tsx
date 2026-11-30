import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/** Un statut porte toujours un libellé : la couleur seule ne transmet jamais l'information (WCAG 1.4.1). */
const badgeVariants = cva('inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium leading-5', {
  variants: {
    variant: {
      default: 'border-transparent bg-primary text-primary-foreground',
      neutral: 'border-border bg-muted text-foreground',
      signal: 'border-signal/40 bg-signal/10 text-signal',
      success: 'border-success/40 bg-success/10 text-success',
      warning: 'border-warning/40 bg-warning/10 text-warning',
      outline: 'border-border text-muted-foreground',
    },
  },
  defaultVariants: { variant: 'neutral' },
});

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
