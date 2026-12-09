import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Text } from './typography';

/** Carte : fond blanc, bord fin, coins 12 px (gabarit TailAdmin). */
export function Card({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={cn('flex flex-col gap-5 rounded-xl border border-gray-200 bg-white p-5 shadow-theme-xs sm:p-6 dark:border-gray-800 dark:bg-gray-900', className)}>{children}</section>;
}

export type BadgeVariant =
  | 'progress' | 'won' | 'lost' | 'paused' | 'accent'
  | 'blue' | 'green' | 'pink' | 'yellow' | 'teal' | 'purple' | 'red' | 'cyan' | 'orange' | 'neutral' | 'warning' | 'default' | 'transparent';

/** Teintes sémantiques (tokens du thème) : étapes et statut. Mêmes couleurs que les colonnes du Kanban. */
const TONE_BADGE_VARIANTS: Record<'progress' | 'won' | 'lost' | 'paused' | 'accent', string> = {
  progress: 'bg-tint-progress text-tone-progress',
  won: 'bg-tint-won text-tone-won',
  lost: 'bg-tint-lost text-tone-lost',
  paused: 'bg-tint-paused text-tone-paused',
  accent: 'bg-tint-accent text-tone-accent',
};

/** Couleurs des étiquettes, réutilisées par les puces de filtre pour rester cohérentes. */
export const BADGE_VARIANTS: Record<BadgeVariant, string> = {
  ...TONE_BADGE_VARIANTS,
  blue: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  green: 'bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-400',
  pink: 'bg-pink-50 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300',
  yellow: 'bg-yellow-50 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-300',
  teal: 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
  purple: 'bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300',
  red: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400',
  cyan: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300',
  orange: 'bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300',
  neutral: 'bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-gray-300',
  warning: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  default: 'bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-gray-300',
  transparent: 'border border-gray-300 text-gray-700 dark:border-gray-600 dark:text-gray-300',
};

/** Étiquette colorée. La couleur n'est jamais seule : le libellé porte l'information. */
export function Badge({ label, variant = 'default', icon }: { label: string; variant?: BadgeVariant; icon?: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium', BADGE_VARIANTS[variant])}>
      {icon}
      {label}
    </span>
  );
}

/** Pastille aux initiales (sans image) : accessible par le nom complet en titre. */
export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <span aria-label={name} title={name} className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-brand-50 font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-300', size === 'sm' ? 'size-7 text-xs' : 'size-9 text-sm')}>
      {initials}
    </span>
  );
}

/** État vide : une phrase qui dit quoi faire ensuite, sans décor. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-2 py-8 text-center">
      <Text tone="secondary">{title}</Text>
      {children}
    </div>
  );
}
