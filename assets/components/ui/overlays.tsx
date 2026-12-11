import { createContext, useContext, useEffect, useId, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Button, type ButtonVariant } from './button';

interface DrawerProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nom accessible du panneau (annoncé à l'ouverture). */
  label: string;
  side?: 'start' | 'end';
  /** Boîte de dialogue centrée (confirmation) au lieu d'un panneau latéral. */
  centered?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Panneau latéral pleine hauteur, sur un <dialog> modal natif : focus piégé, Échap et inertie du reste
 * de la page sont gérés par le navigateur. Un clic sur le fond ferme le panneau.
 */
export function Drawer({ isOpen, onOpenChange, label, side = 'end', centered = false, className, children }: DrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  // Échap ferme le panneau, quel que soit l'élément qui a le focus (écoute au niveau du document).
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onOpenChange]);

  // Fermeture par Échap ou par le navigateur : on répercute l'état vers le parent.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => onOpenChange(false);
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onOpenChange]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={label}
      onClick={(event) => {
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
      className={cn(
        // En sombre, la surface (carte) se détache du fond de page par sa couleur, sa bordure et un voile plus opaque.
        'border border-gray-200 bg-white p-0 text-foreground shadow-theme-lg backdrop:bg-gray-900/50 dark:border-border dark:bg-card dark:backdrop:bg-black/60',
        centered
          ? 'm-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] max-w-none rounded-xl'
          : cn('m-0 h-dvh max-h-dvh w-[min(42rem,100vw)] max-w-none', side === 'end' ? 'right-0 left-auto' : 'right-auto left-0'),
        className,
      )}
    >
      <div className={cn('flex min-h-0 flex-col p-5 sm:p-6', centered ? 'gap-4' : 'h-full')}>{children}</div>
    </dialog>
  );
}

/** Boîte de dialogue centrée (confirmation, choix obligatoire) : même comportement modal que le Drawer. */
export function Dialog(props: Omit<DrawerProps, 'centered' | 'side'>) {
  return <Drawer {...props} centered />;
}

const MenuContext = createContext<() => void>(() => undefined);

interface DropdownMenuProps {
  /** iconOnly : seule l'icône est visible ; le libellé reste le nom accessible (aria-label). */
  button: { label: string; icon?: ReactNode; variant?: ButtonVariant; iconOnly?: boolean; 'aria-label'?: string };
  alignment?: 'start' | 'end';
  menuWidth?: number;
  children: ReactNode;
}

/** Menu déroulant : déclencheur à aria-expanded, éléments role="menuitem", fermeture par Échap et clic extérieur. */
export function DropdownMenu({ button, alignment = 'start', menuWidth = 200, children }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        rootRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    // Le focus va au premier élément du menu, pour le clavier.
    document.getElementById(menuId)?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, menuId]);

  return (
    <div ref={rootRef} className="relative">
      <Button
        variant={button.variant ?? 'ghost'}
        icon={button.icon}
        label={button.label}
        isIconOnly={button.iconOnly}
        aria-label={button['aria-label']}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((current) => !current)}
      >
        {button.iconOnly ? undefined : button.label}
      </Button>
      {open && (
        <ul
          id={menuId}
          role="menu"
          className={cn('absolute z-50 mt-2 grid gap-0.5 rounded-xl border border-gray-200 bg-white p-2 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900', alignment === 'end' ? 'right-0' : 'left-0')}
          style={{ width: menuWidth }}
        >
          <MenuContext.Provider value={() => setOpen(false)}>{children}</MenuContext.Provider>
        </ul>
      )}
    </div>
  );
}

interface DropdownMenuItemProps {
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  label: string;
  onClick: () => void;
  endContent?: ReactNode;
}

export function DropdownMenuItem({ icon: Icon, label, onClick, endContent }: DropdownMenuItemProps) {
  const close = useContext(MenuContext);
  return (
    <li role="none">
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          close();
          onClick();
        }}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-gray-700 hover:bg-gray-100 focus-visible:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
      >
        {Icon && <Icon className="size-4 shrink-0 text-gray-600 dark:text-gray-400" aria-hidden />}
        <span className="flex-1">{label}</span>
        {endContent}
      </button>
    </li>
  );
}

export function DropdownMenuDivider() {
  return <li role="separator" className="my-1 h-px bg-gray-200 dark:bg-gray-800" />;
}
