import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

interface SidePanelProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Actions en bas du panneau. */
  footer?: ReactNode;
}

/** Panneau « Voir » à droite, plein hauteur et large : même présentation sur toutes les pages. */
export function SidePanel({ open, onClose, title, description, children, footer }: SidePanelProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="left-auto right-0 top-0 h-dvh max-h-dvh w-full max-w-2xl translate-x-0 translate-y-0 content-start gap-5 overflow-y-auto rounded-none border-y-0 border-r-0 p-6">
        <DialogTitle className="font-serif text-2xl leading-tight">{title}</DialogTitle>
        {description && <DialogDescription className="text-sm text-muted-foreground">{description}</DialogDescription>}
        <div className="grid gap-4 text-sm">{children}</div>
        {footer && <div className="mt-auto flex flex-wrap gap-2 border-t border-border pt-4">{footer}</div>}
      </DialogContent>
    </Dialog>
  );
}

/** Propriétés en lignes de registre : libellé à gauche, valeur à droite, filets entre les lignes. */
export function PropertyList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-border border-y border-border">
      {items.map((item) => (
        <div key={item.label} className="grid grid-cols-[8rem_minmax(0,1fr)] gap-4 py-2.5">
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className="min-w-0 break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
