import { Link } from 'react-router-dom';
import { Badge, Card } from '@/components/ui/surfaces';
import { Button } from '@/components/ui/button';
import { Heading, Text } from '@/components/ui/typography';
import type { Agenda, AgendaEntry } from '@/app/types';
import { formatDate, formatDateTime } from '@/lib/dates';

const LIMIT = 5;

export interface TodoPanelProps {
  agenda: Agenda | null;
  error: string | null;
  onRetry: () => void;
  now: Date;
}

function EntryRow({ entry }: { entry: AgendaEntry }) {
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
      <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
        {entry.overdue && <Badge variant="warning" label="En retard" />}
        <time dateTime={entry.date ?? undefined}>{when}</time>
      </div>
    </li>
  );
}

/**
 * « À traiter » : relances en retard, puis entretiens et tâches des prochains jours.
 * Les listes viennent de /api/agenda ; seules les entrées sans date passée sont gardées.
 */
export function TodoPanel({ agenda, error, onRetry, now }: TodoPanelProps) {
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
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <Heading level={3}>En retard ({agenda.overdue.length})</Heading>
          {overdue.length === 0 ? (
            <Text tone="secondary">Aucune tâche en retard.</Text>
          ) : (
            <ul className="mt-2 divide-y divide-gray-100 dark:divide-gray-800">
              {overdue.map((entry) => <EntryRow key={`${entry.kind}-${entry.id}`} entry={entry} />)}
            </ul>
          )}
        </div>
        <div>
          <Heading level={3}>Prochains 7 jours</Heading>
          {upcoming.length === 0 ? (
            <Text tone="secondary">Rien de planifié sur les 7 prochains jours.</Text>
          ) : (
            <ul className="mt-2 divide-y divide-gray-100 dark:divide-gray-800">
              {upcoming.map((entry) => <EntryRow key={`${entry.kind}-${entry.id}`} entry={entry} />)}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}
