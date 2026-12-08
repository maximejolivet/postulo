import type { ReactNode } from 'react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';

interface SidePanelProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Actions en bas du panneau. */
  footer?: ReactNode;
}

/** Réglages du panneau « Voir » : à droite, pleine hauteur, même présentation sur toutes les pages. */
export const SIDE_PANEL_LAYOUT = {
  position: { top: 0, bottom: 0, end: 0 },
  width: 'min(42rem, 100vw)',
  maxHeight: '100dvh',
  padding: 6,
} as const;

export function SidePanel({ open, onClose, title, description, children, footer }: SidePanelProps) {
  return (
    <Dialog isOpen={open} onOpenChange={(next) => !next && onClose()} {...SIDE_PANEL_LAYOUT}>
      <DialogHeader title={title} subtitle={description} onOpenChange={(next) => !next && onClose()} />
      <div className="grid gap-4 text-sm">{children}</div>
      {footer && <div className="mt-auto flex flex-wrap gap-2 border-t border-border pt-4">{footer}</div>}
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
