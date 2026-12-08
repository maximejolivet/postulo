import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  id: string;
  title: string;
  /** Icône de la section, dans une vignette sobre (repère visuel, jamais le seul signal). */
  icon?: LucideIcon;
  /** Phrase d'accroche : ce que l'on voit ici, en clair. */
  lead?: ReactNode;
  /** Actions à droite du titre (boutons, filtres). */
  actions?: ReactNode;
  className?: string;
}

/** En-tête de page façon document : icône, titre, phrase d'accroche et actions alignées. */
export function PageHeader({ id, title, icon: Icon, lead, actions, className }: PageHeaderProps) {
  return (
    <header className={cn('flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="grid min-w-0 gap-2">
        <div className="flex items-center gap-3">
          {Icon && (
            <span aria-hidden="true" className="grid size-9 place-items-center rounded-sm border border-border bg-card text-primary">
              <Icon className="size-4" />
            </span>
          )}
          <h1 id={id} className="truncate">
            {title}
          </h1>
        </div>
        {lead && <p className="text-sm text-muted-foreground">{lead}</p>}
      </div>
      {actions}
    </header>
  );
}
