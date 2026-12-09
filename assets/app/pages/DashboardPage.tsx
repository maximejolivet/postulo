import { useCallback, useEffect, useState } from 'react';
import { Button, SegmentedControl } from '@/components/ui/button';
import { ApiError, apiRequest } from '../api';
import type { Agenda, ApplicationSummary, Dashboard, Page } from '../types';
import { StatCards, StatCardsSkeleton } from '@/components/admin/stat-cards';
import { SentChart } from '@/components/admin/sent-chart';
import { RecentTable } from '@/components/admin/recent-table';
import { TodoPanel } from '@/components/admin/todo-panel';
import { ActionsPanel } from '@/components/admin/actions-panel';
import { BreakdownCard } from '@/components/admin/breakdown-card';
import { Heading, Text } from '@/components/ui/typography';
import { DASHBOARD_PERIODS, periodBounds, upcomingBounds, type PeriodDays } from '@/lib/period';

/**
 * Premier écran : ce qui demande une action aujourd'hui, puis les indicateurs (sur la période choisie),
 * les candidatures récentes et la courbe des envois. Structure reprise du gabarit MIT (voir NOTICE.md).
 */
export function DashboardPage({ displayName }: { displayName: string }) {
  const [days, setDays] = useState<PeriodDays>(90);
  const [data, setData] = useState<Dashboard | null>(null);
  const [agenda, setAgenda] = useState<Agenda | null>(null);
  const [recent, setRecent] = useState<ApplicationSummary[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [agendaError, setAgendaError] = useState<string | null>(null);
  const [recentError, setRecentError] = useState<string | null>(null);

  const loadDashboard = useCallback(() => {
    setMessage(null);
    const { from, to } = periodBounds(days);
    apiRequest<Dashboard>(`/api/dashboard?from=${from}&to=${to}`)
      .then(setData)
      .catch((caught: unknown) => setMessage(caught instanceof ApiError ? caught.message : 'Chargement impossible.'));
  }, [days]);

  const loadAgenda = useCallback(() => {
    setAgendaError(null);
    const { from, to } = upcomingBounds(7);
    apiRequest<Agenda>(`/api/agenda?from=${from}&to=${to}`)
      .then(setAgenda)
      .catch((caught: unknown) => setAgendaError(caught instanceof ApiError ? caught.message : 'Impossible de charger les tâches à traiter.'));
  }, []);

  const loadRecent = useCallback(() => {
    setRecentError(null);
    apiRequest<Page<ApplicationSummary>>('/api/applications?perPage=8&archived=0')
      .then((page) => setRecent(page.items ?? []))
      .catch((caught: unknown) => setRecentError(caught instanceof ApiError ? caught.message : 'Impossible de charger les candidatures récentes.'));
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    loadAgenda();
    loadRecent();
  }, [loadAgenda, loadRecent]);

  return (
    <section aria-labelledby="titre-tableau" className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <div id="titre-tableau"><Heading level={1}>Aujourd’hui</Heading></div>
          <Text tone="secondary">Bonjour {displayName}.</Text>
        </div>
        <SegmentedControl
          label="Période des indicateurs et de la courbe"
          value={String(days)}
          size="sm"
          options={DASHBOARD_PERIODS.map((period) => ({ value: String(period.days), label: period.label }))}
          onChange={(value) => setDays(Number(value) as PeriodDays)}
        />
      </header>

      <TodoPanel
        agenda={agenda}
        error={agendaError}
        onRetry={loadAgenda}
        onChanged={() => {
          loadAgenda();
          loadDashboard();
        }}
        now={new Date()}
      />

      {data && <ActionsPanel actions={data.actions} />}

      {message && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm font-medium text-red-600 dark:text-red-400">
          <span>{message}</span>
          <Button variant="secondary" size="sm" onClick={loadDashboard} label="Réessayer" />
        </div>
      )}

      {data ? <StatCards data={data} /> : !message && <StatCardsSkeleton />}

      {data && (
        <div className="grid gap-6 lg:grid-cols-2">
          <BreakdownCard title="Taux de réponse par canal" description="Candidatures envoyées sur la période, selon le canal utilisé." rows={data.byChannel} />
          <BreakdownCard title="Taux de réponse par origine" description="Candidatures envoyées sur la période, selon leur origine." rows={data.byOrigin} />
        </div>
      )}

      {recent && <RecentTable rows={recent} />}
      {recentError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm font-medium text-red-600 dark:text-red-400">
          <span>{recentError}</span>
          <Button variant="secondary" size="sm" onClick={loadRecent} label="Réessayer" />
        </div>
      )}

      <SentChart days={days} />
    </section>
  );
}
