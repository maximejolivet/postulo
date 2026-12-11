import type { ReactNode, ThHTMLAttributes, TdHTMLAttributes } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SortDirection = 'ascending' | 'descending';
export interface SortState {
  key: string;
  direction: SortDirection;
}
export type SortValue = string | number | null;

/** Clic sur une colonne : croissant, puis décroissant, puis croissant. Pas de retour à l'ordre d'origine. */
export function nextSort(current: SortState | null, key: string): SortState {
  if (current?.key === key && current.direction === 'ascending') {
    return { key, direction: 'descending' };
  }
  return { key, direction: 'ascending' };
}

/** Valeurs vides toujours en fin de liste, quel que soit le sens ; texte comparé en français, nombres par valeur. */
export function compareSortValues(a: SortValue, b: SortValue, direction: SortDirection): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  const result = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'fr', { numeric: true, sensitivity: 'base' });
  return direction === 'ascending' ? result : -result;
}

/** Copie triée des lignes ; sans tri, les lignes gardent leur ordre d'origine. */
export function sortRows<T>(rows: T[], sort: SortState | null, valueOf: (row: T, key: string) => SortValue): T[] {
  if (!sort) return rows;
  return [...rows].sort((a, b) => compareSortValues(valueOf(a, sort.key), valueOf(b, sort.key), sort.direction));
}

/**
 * Tri multi-critères : le premier critère de la liste prime, les suivants départagent les égalités.
 * Clic simple : remplace le tri par cette colonne. Maj + clic : ajoute la colonne en critère secondaire,
 * puis bascule son sens (croissant, décroissant), puis la retire.
 */
export function toggleSort(sorts: SortState[], key: string, additive: boolean): SortState[] {
  if (!additive) {
    const onlyCurrent = sorts.length === 1 ? sorts[0] : null;
    return [nextSort(onlyCurrent, key)];
  }
  const existing = sorts.find((sort) => sort.key === key);
  if (!existing) return [...sorts, { key, direction: 'ascending' }];
  if (existing.direction === 'ascending') return sorts.map((sort) => (sort.key === key ? { key, direction: 'descending' } : sort));
  return sorts.filter((sort) => sort.key !== key);
}

/** Copie triée selon plusieurs critères ; le tri de Array.prototype.sort est stable, donc l'ordre d'origine départage le reste. */
export function sortRowsBy<T>(rows: T[], sorts: SortState[], valueOf: (row: T, key: string) => SortValue): T[] {
  if (sorts.length === 0) return rows;
  return [...rows].sort((a, b) => {
    for (const sort of sorts) {
      const result = compareSortValues(valueOf(a, sort.key), valueOf(b, sort.key), sort.direction);
      if (result !== 0) return result;
    }
    return 0;
  });
}

/** En-tête triable : bouton au clavier, `aria-sort` pour les lecteurs d'écran, flèche visible pour le sens. */
export function SortableHeaderCell({
  label,
  sortKey,
  sort,
  rank,
  onSort,
}: {
  label: string;
  sortKey: string;
  sort: SortState | null;
  /** Position du critère quand plusieurs colonnes sont triées (1 = principal). */
  rank?: number;
  onSort: (key: string, additive: boolean) => void;
}) {
  const active = sort?.key === sortKey ? sort.direction : null;
  const ariaSort: 'ascending' | 'descending' | 'none' = active ?? 'none';
  const Icon = active === 'ascending' ? ArrowUp : active === 'descending' ? ArrowDown : ArrowUpDown;
  return (
    <TableHeaderCell scope="col" aria-sort={ariaSort}>
      <button
        type="button"
        onClick={(event) => onSort(sortKey, event.shiftKey)}
        className={cn('inline-flex items-center gap-1 rounded-sm font-medium hover:text-foreground', active && 'text-brand-600 dark:text-brand-300')}
      >
        {label}
        <Icon className={cn('size-3.5', !active && 'opacity-50')} aria-hidden="true" />
        {rank !== undefined && <span className="text-xs tabular-nums" aria-hidden="true">{rank}</span>}
      </button>
    </TableHeaderCell>
  );
}

/** Tableau défilant horizontalement sur petit écran ; le caption doit décrire le contenu (lecteurs d'écran). */
export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      <table className={cn('min-w-full text-left text-sm', className)}>{children}</table>
    </div>
  );
}

export function TableHeader({ children }: { children: ReactNode }) {
  return <thead className="bg-gray-50 dark:bg-white/5">{children}</thead>;
}

export function TableBody({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-gray-200 dark:divide-gray-800">{children}</tbody>;
}

export function TableRow({ children, className }: { children: ReactNode; className?: string }) {
  return <tr className={cn('hover:bg-gray-50 dark:hover:bg-white/5', className)}>{children}</tr>;
}

export function TableHeaderCell({ children, className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th className={cn('px-4 py-3 text-xs font-medium text-gray-600 dark:text-gray-400', className)} {...props}>
      {children}
    </th>
  );
}

export function TableCell({ children, className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={cn('px-4 py-3 align-middle text-gray-700 dark:text-gray-300', className)} {...props}>
      {children}
    </td>
  );
}
