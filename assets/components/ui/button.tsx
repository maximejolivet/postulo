import type { AnchorHTMLAttributes, ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from 'react';
import { cn } from '@/lib/utils';

/** Variantes de bouton, calquées sur les boutons du gabarit TailAdmin (MIT, voir NOTICE.md). */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'warning' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

const BASE =
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-transparent text-sm font-medium transition-colors outline-hidden select-none focus-visible:ring-3 focus-visible:ring-brand-500/20 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-foreground shadow-theme-xs hover:bg-brand-700 dark:hover:bg-gray-200',
  secondary: 'border-gray-300 bg-white text-gray-700 shadow-theme-xs hover:bg-gray-50 hover:text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700/60',
  ghost: 'text-gray-700 hover:bg-gray-100 hover:text-gray-800 dark:text-gray-300 dark:hover:bg-white/5 dark:hover:text-white',
  warning: 'bg-amber-500 text-gray-900 shadow-theme-xs hover:bg-amber-600',
  destructive: 'bg-red-600 text-white shadow-theme-xs hover:bg-red-700',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5',
  md: 'h-10 px-4',
  lg: 'h-11 px-5',
};

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Libellé du bouton ; avec isIconOnly, il sert d'étiquette accessible. */
  label?: string;
  icon?: ReactNode;
  isIconOnly?: boolean;
  isDisabled?: boolean;
  /** Affiche un lien stylé en bouton (navigation ou téléchargement). */
  href?: string;
  fullWidth?: boolean;
  children?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

export function buttonClassName({ variant = 'primary', size = 'md', fullWidth = false, isIconOnly = false, className }: { variant?: ButtonVariant; size?: ButtonSize; fullWidth?: boolean; isIconOnly?: boolean; className?: string }) {
  return cn(BASE, VARIANTS[variant], SIZES[size], isIconOnly && 'w-10 px-0', fullWidth && 'w-full', className);
}

export function Button({ variant = 'primary', size = 'md', label, icon, isIconOnly = false, isDisabled = false, href, fullWidth, children, className, type = 'button', ...props }: ButtonProps) {
  const classes = buttonClassName({ variant, size, fullWidth, isIconOnly, className });
  const content = children ?? (isIconOnly ? null : label);
  // Désactivé : aria-disabled et non disabled, pour rester focusable et annoncé par les lecteurs d'écran.
  const disabledProps = isDisabled ? { 'aria-disabled': true, onClick: (event: MouseEvent) => event.preventDefault(), className: cn(classes, 'cursor-not-allowed opacity-50') } : {};
  if (href !== undefined) {
    return (
      <a href={href} className={classes} aria-label={isIconOnly ? label : undefined} title={isIconOnly ? label : undefined} {...(props as AnchorHTMLAttributes<HTMLAnchorElement>)}>
        {icon}
        {content}
      </a>
    );
  }
  return (
    <button
      type={type}
      className={classes}
      disabled={props.disabled}
      aria-label={isIconOnly ? label : props['aria-label']}
      title={isIconOnly ? label : props.title}
      {...props}
      {...disabledProps}
    >
      {icon}
      {content}
    </button>
  );
}

interface ToggleButtonProps {
  label: string;
  isPressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  icon?: ReactNode;
  size?: ButtonSize;
}

/** Bouton à deux états (aria-pressed) : filtres et options binaires. */
export function ToggleButton({ label, isPressed, onPressedChange, icon, size = 'md' }: ToggleButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={isPressed}
      onClick={() => onPressedChange(!isPressed)}
      className={buttonClassName({ variant: isPressed ? 'primary' : 'secondary', size })}
    >
      {icon}
      {label}
    </button>
  );
}

interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  size?: ButtonSize;
}

/** Choix exclusif entre quelques vues (liste ou cartes) : un groupe de boutons à état pressé. */
export function SegmentedControl<T extends string>({ label, value, onChange, options, size = 'md' }: SegmentedControlProps<T>) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-[10px] border border-gray-200 bg-white p-1 shadow-theme-xs dark:border-gray-700 dark:bg-gray-900">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 font-medium transition-colors [&_svg]:size-4',
              size === 'sm' ? 'h-8 text-xs' : 'h-9 text-sm',
              active ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' : 'text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200',
            )}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
