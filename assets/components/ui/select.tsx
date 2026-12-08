import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Liste de choix native, stylée : accessible au clavier et aux lecteurs d'écran sans dépendance.
 * La flèche est une icône décorative superposée (le select natif garde son comportement).
 */
const Select = React.forwardRef<HTMLSelectElement, React.ComponentProps<'select'>>(({ className, children, ...props }, ref) => (
  <span className="relative inline-flex w-full min-w-0">
    <select
      ref={ref}
      className={cn(
        'flex h-10 w-full min-w-0 appearance-none rounded-sm border border-input bg-card px-3 py-2 pr-9 text-sm text-foreground',
        'aria-[invalid=true]:border-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60',
        className,
      )}
      {...props}
    >
      {children}
    </select>
    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
  </span>
));
Select.displayName = 'Select';

export { Select };
