import * as React from 'react';
import { cn } from '@/lib/utils';

/** Liste de choix native, stylée : accessible au clavier et aux lecteurs d'écran sans dépendance. */
const Select = React.forwardRef<HTMLSelectElement, React.ComponentProps<'select'>>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'flex h-10 w-full min-w-0 appearance-none rounded-md border border-input bg-card px-3 py-2 pr-9 text-sm text-foreground',
      'bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%278%27 viewBox=%270 0 12 8%27%3E%3Cpath d=%27M1 1l5 5 5-5%27 fill=%27none%27 stroke=%27%234a5a70%27 stroke-width=%271.6%27/%3E%3C/svg%3E")] bg-[length:12px_8px] bg-[right_0.75rem_center] bg-no-repeat',
      'aria-[invalid=true]:border-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60',
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';

export { Select };
