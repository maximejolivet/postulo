import { useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { pickNextAction, type NextAction } from '../next-action';
import type { Interview, Page, TaskItem, TechnicalTest } from '../types';
import { Badge, Card } from '@/components/ui/surfaces';
import { Heading, Text } from '@/components/ui/typography';
import { formatDate, formatDateTime } from '@/lib/dates';

const KIND_LABEL: Record<NextAction['kind'], string> = { task: 'Tâche', interview: 'Entretien', test: 'Test' };

/**
 * « Prochaine action » en tête de fiche (UC-21). Recharge quand `revision` change, pour suivre
 * les modifications faites ailleurs sur la fiche (entretiens, tests).
 */
export function NextActionCard({ applicationId, revision }: { applicationId: string; revision: number }) {
  const [next, setNext] = useState<NextAction | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    Promise.all([
      apiRequest<Page<TaskItem>>(`/api/tasks?applicationId=${applicationId}&status=open&perPage=100`),
      apiRequest<Interview[]>(`/api/applications/${applicationId}/interviews`),
      apiRequest<TechnicalTest[]>(`/api/applications/${applicationId}/technical-tests`),
    ])
      .then(([tasks, interviews, tests]) => {
        if (!cancelled) {
          setNext(pickNextAction({ tasks: tasks.items, interviews, tests, now: new Date() }));
          setStatus('ready');
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setMessage(caught instanceof ApiError ? caught.message : 'Impossible de charger la prochaine action.');
          setStatus('error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [applicationId, revision]);

  return (
    <section aria-labelledby="titre-prochaine-action">
      <Card>
        <div className="grid gap-2">
          <div id="titre-prochaine-action"><Heading level={2}>Prochaine action</Heading></div>
          {status === 'loading' && <Text tone="secondary" aria-busy="true">Chargement de la prochaine action…</Text>}
          {status === 'error' && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{message}</p>}
          {status === 'ready' && next === null && <Text tone="secondary">Aucune action planifiée. Ajoutez une tâche, un entretien ou un test dans les sections ci-dessous.</Text>}
          {status === 'ready' && next !== null && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral" label={KIND_LABEL[next.kind]} />
              <span className="text-sm font-medium text-gray-800 dark:text-white/90">{next.title}</span>
              {next.overdue && <Badge variant="warning" label="En retard" />}
              <time className="text-xs text-gray-600 dark:text-gray-400" dateTime={next.date}>
                {next.kind === 'interview' ? formatDateTime(next.date) : formatDate(next.date)}
              </time>
            </div>
          )}
        </div>
      </Card>
    </section>
  );
}
