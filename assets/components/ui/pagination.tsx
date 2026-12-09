import { useEffect, useState } from 'react';
import { Button } from './button';

/**
 * Pagination côté client sur une liste déjà chargée, triée et filtrée. Retour à la page 1 quand `resetKey` change.
 */
export function usePagination<T>(items: T[], pageSize: number, resetKey: unknown) {
  const [requested, setRequested] = useState(1);
  // Clé sérialisée : un tableau recréé à chaque rendu ne doit pas remettre la page à zéro.
  const key = JSON.stringify(resetKey);
  useEffect(() => {
    setRequested(1);
  }, [key]);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(requested, pageCount);
  return { page, pageCount, pageItems: items.slice((page - 1) * pageSize, page * pageSize), setPage: setRequested };
}

/** Barre « Précédent / Suivant » ; rien à afficher quand une seule page existe. */
export function PaginationNav({ page, pageCount, onPageChange }: { page: number; pageCount: number; onPageChange: (page: number) => void }) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-sm text-muted-foreground">
        Page {page} sur {pageCount}
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" isDisabled={page <= 1} onClick={() => onPageChange(page - 1)} label="Précédent" />
        <Button variant="secondary" size="sm" isDisabled={page >= pageCount} onClick={() => onPageChange(page + 1)} label="Suivant" />
      </div>
    </nav>
  );
}
