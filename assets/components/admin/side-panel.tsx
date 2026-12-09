import { type ReactNode, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/overlays';
import { Heading, Text } from '@/components/ui/typography';

interface SidePanelProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Actions en bas du panneau. */
  footer?: ReactNode;
}

/** Panneau à droite, pleine hauteur, qui glisse de droite à gauche : même présentation sur toutes les pages. */
export function SidePanel({ open, onClose, title, description, children, footer }: SidePanelProps) {
  // Le focus entre dans le panneau à l'ouverture (clavier et lecteurs d'écran).
  const headerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) {
      headerRef.current?.focus();
    }
  }, [open]);
  return (
    <Drawer isOpen={open} onOpenChange={(next) => !next && onClose()} label={title}>
      <div className="flex min-h-0 flex-1 flex-col">
        <div ref={headerRef} tabIndex={-1} className="flex items-start justify-between gap-4 border-b border-gray-200 pb-4 outline-none dark:border-gray-800">
          <div className="grid min-w-0 gap-1">
            <Heading level={2}>{title}</Heading>
            {description && <Text tone="secondary">{description}</Text>}
          </div>
          <Button variant="ghost" size="sm" isIconOnly icon={<X aria-hidden="true" />} onClick={onClose} label="Fermer le panneau" />
        </div>
        <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto py-4 text-sm">{children}</div>
        {footer && <div className="mt-auto flex flex-wrap gap-2 border-t border-gray-200 pt-4 dark:border-gray-800">{footer}</div>}
      </div>
    </Drawer>
  );
}

/** Propriétés en lignes de registre : libellé à gauche, valeur à droite, filets entre les lignes. */
export function PropertyList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-gray-200 border-y border-gray-200 dark:divide-gray-800 dark:border-gray-800">
      {items.map((item) => (
        <div key={item.label} className="grid grid-cols-[8rem_minmax(0,1fr)] gap-4 py-2.5">
          <dt className="text-gray-600 dark:text-gray-400">{item.label}</dt>
          <dd className="min-w-0 break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
