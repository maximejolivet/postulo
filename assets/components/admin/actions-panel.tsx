import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/surfaces';
import { Heading, Text } from '@/components/ui/typography';
import type { DashboardActions } from '@/app/types';
import { formatDate, formatDateTime } from '@/lib/dates';

export interface ActionsPanelProps {
  actions: DashboardActions;
}

function Remaining({ count, shown }: { count: number; shown: number }) {
  return count > shown ? <Text tone="secondary">Et {count - shown} autre(s), dans la liste des candidatures.</Text> : null;
}

/**
 * Actions de suivi, indépendantes de la période : comptes rendus d'entretiens à rédiger (BR-69),
 * candidatures dormantes (BR-70). Aucune action n'est exécutée ici : on ouvre la fiche.
 */
export function ActionsPanel({ actions }: ActionsPanelProps) {
  const { interviewsWithoutReport: reports, dormant } = actions;

  return (
    <Card id="actions-suivi">
      <Heading level={2}>Actions de suivi</Heading>
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <Heading level={3}>Comptes rendus à rédiger ({reports.count})</Heading>
          {reports.items.length === 0 ? (
            <Text tone="secondary">Tous vos entretiens passés ont un compte rendu.</Text>
          ) : (
            <ul className="mt-2 divide-y divide-gray-100 dark:divide-gray-800">
              {reports.items.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <Link to={`/candidatures/${item.application.id}`} className="font-medium text-gray-800 underline-offset-4 hover:underline dark:text-white/90">
                    {item.application.title}
                  </Link>
                  <span className="text-xs text-gray-600 dark:text-gray-400">
                    {item.title} · <time dateTime={item.startsAt}>{formatDateTime(item.startsAt)}</time>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Remaining count={reports.count} shown={reports.items.length} />
        </div>
        <div>
          <Heading level={3}>Candidatures dormantes ({dormant.count})</Heading>
          <Text tone="secondary">Aucune modification depuis plus de {dormant.afterDays} jours et aucune tâche ouverte.</Text>
          {dormant.items.length === 0 ? (
            <Text tone="secondary">Aucune candidature dormante.</Text>
          ) : (
            <ul className="mt-2 divide-y divide-gray-100 dark:divide-gray-800">
              {dormant.items.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <Link to={`/candidatures/${item.id}`} className="font-medium text-gray-800 underline-offset-4 hover:underline dark:text-white/90">
                    {item.title}
                  </Link>
                  <span className="text-xs text-gray-600 dark:text-gray-400">
                    {item.company} · modifiée le <time dateTime={item.updatedAt}>{formatDate(item.updatedAt)}</time>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Remaining count={dormant.count} shown={dormant.items.length} />
        </div>
      </div>
    </Card>
  );
}
