import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card } from '@/components/ui/surfaces';
import { Button } from '@/components/ui/button';
import { Heading, Text } from '@/components/ui/typography';
import type { Agenda, AgendaEntry } from '@/app/types';
import { ApiError, apiRequest } from '@/app/api';
import { formatDate, formatDateTime } from '@/lib/dates';

const LIMIT = 5;

export interface TodoPanelProps {
  agenda: Agenda | null;
  error: string | null;
  onRetry: () => void;
  /** Appelé après qu'une tâche a été marquée faite, pour recharger les listes. */
  onChanged?: () => void;
  now: Date;
}

function EntryRow({ entry, onComplete, busy }: { entry: AgendaEntry; onComplete?: (entry: AgendaEntry) => void; busy: boolean }) {
  const when = entry.kind === 'interview' ? formatDateTime(entry.date) : formatDate(entry.date);
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
      <div className="grid min-w-0 gap-0.5">
        <span className="text-sm font-medium text-gray-800 dark:text-white/90">{entry.title}</span>
        {entry.application && (
          <Link to={`/candidatures/${entry.application.id}`} className="text-xs text-gray-600 underline-offset-4 hover:underline dark:text-gray-400">
            {entry.application.title}
          </Link>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
        {entry.overdue && <Badge variant="warning" label="En retard" />}
        <time dateTime={entry.date ?? undefined}>{when}</time>
        {onComplete && entry.kind === 'task' && (
          <Button variant="secondary" size="sm" aria-label={`Marquer faite : ${entry.title}`} onClick={() => onComplete(entry)} isDisabled={busy}>
            Marquer faite
          </Button>
        )}
      </div>
    </li>
  );
}

/**
 * « À traiter » : relances en retard, puis entretiens et tâches des prochains jours.
 * Les listes viennent de /api/agenda ; seules les entrées sans date passée sont gardées.
 * Une tâche peut être marquée faite directement (UC-20).
 */
export function TodoPanel({ agenda, error, onRetry, onChanged, now }: TodoPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  /** Dernière tâche marquée faite : permet de l'annuler (contrôle de l'utilisateur). */
  const [undoable, setUndoable] = useState<{ id: string; title: string } | null>(null);

  async function complete(entry: AgendaEntry) {
    setBusyId(`${entry.kind}-${entry.id}`);
    setActionError(null);
    try {
      await apiRequest(`/api/tasks/${entry.id}/complete`, { method: 'POST' });
      setUndoable({ id: entry.id, title: entry.title });
      onChanged?.();
    } catch (caught: unknown) {
      setActionError(caught instanceof ApiError ? caught.message : 'Impossible de marquer la tâche faite.');
    } finally {
      setBusyId(null);
    }
  }

  async function undo(target: { id: string; title: string }) {
    setActionError(null);
    try {
      await apiRequest(`/api/tasks/${target.id}/reopen`, { method: 'POST' });
      setUndoable(null);
      onChanged?.();
    } catch (caught: unknown) {
      setActionError(caught instanceof ApiError ? caught.message : 'Impossible d’annuler.');
    }
  }

  if (error) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm font-medium text-red-600 dark:text-red-400">
        <span>{error}</span>
        <Button variant="secondary" size="sm" onClick={onRetry} label="Réessayer" />
      </div>
    );
  }

  if (!agenda) {
    return (
      <Card>
        <Text tone="secondary" aria-busy="true">Chargement des tâches à traiter…</Text>
      </Card>
    );
  }

  const overdue = agenda.overdue.slice(0, LIMIT);
  const upcoming = agenda.items
    .filter((entry) => !entry.overdue && (entry.kind !== 'interview' || Date.parse(entry.date ?? '') >= now.getTime()))
    .slice(0, LIMIT);

  return (
    <Card id="a-traiter">
      <Heading level={2}>À traiter</Heading>
      {actionError && <p role="alert" className="mt-2 text-sm font-medium text-red-600 dark:text-red-400">{actionError}</p>}
      {undoable && (
        <div role="status" className="mt-2 flex flex-wrap items-center gap-3 text-sm">
          <span>Tâche « {undoable.title} » marquée faite.</span>
          <Button variant="secondary" size="sm" aria-label={`Annuler : remettre « ${undoable.title} » à faire`} onClick={() => void undo(undoable)}>
            Annuler
          </Button>
        </div>
      )}
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <Heading level={3}>En retard ({agenda.overdue.length})</Heading>
          {overdue.length === 0 ? (
            <Text tone="secondary">Aucune tâche en retard.</Text>
          ) : (
            <ul className="mt-2 divide-y divide-gray-100 dark:divide-gray-800">
              {overdue.map((entry) => <EntryRow key={`${entry.kind}-${entry.id}`} entry={entry} onComplete={complete} busy={busyId === `${entry.kind}-${entry.id}`} />)}
            </ul>
          )}
          {agenda.overdue.length > LIMIT && (
            <Link to="/candidatures" className="mt-2 inline-block text-sm text-gray-600 underline-offset-4 hover:underline dark:text-gray-400">
              Et {agenda.overdue.length - LIMIT} autre(s) : voir les candidatures.
            </Link>
          )}
        </div>
        <div>
          <Heading level={3}>Prochains 7 jours</Heading>
          {upcoming.length === 0 ? (
            <Text tone="secondary">Rien de planifié sur les 7 prochains jours.</Text>
          ) : (
            <ul className="mt-2 divide-y divide-gray-100 dark:divide-gray-800">
              {upcoming.map((entry) => <EntryRow key={`${entry.kind}-${entry.id}`} entry={entry} onComplete={complete} busy={busyId === `${entry.kind}-${entry.id}`} />)}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}
