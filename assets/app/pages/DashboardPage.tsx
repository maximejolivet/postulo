import { useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import type { ApplicationSummary, Dashboard, Page } from '../types';
import { StatCards } from '@/components/admin/stat-cards';
import { SentChart } from '@/components/admin/sent-chart';
import { RecentTable } from '@/components/admin/recent-table';

/**
 * Premier écran : ce qui demande une action aujourd'hui, puis les indicateurs avec leurs dénominateurs,
 * la courbe des envois et les candidatures récentes. Structure reprise du gabarit MIT (voir NOTICE.md).
 */
export function DashboardPage({ displayName }: { displayName: string }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [recent, setRecent] = useState<ApplicationSummary[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<Dashboard>('/api/dashboard')
      .then(setData)
      .catch((caught: unknown) => setMessage(caught instanceof ApiError ? caught.message : 'Chargement impossible.'));
    apiRequest<Page<ApplicationSummary>>('/api/applications?perPage=8&archived=0')
      .then((page) => setRecent(page.items ?? []))
      .catch(() => setRecent([]));
  }, []);

  return (
    <section aria-labelledby="titre-tableau" className="grid gap-6">
      <header className="grid gap-1">
        <h1 id="titre-tableau">Aujourd’hui</h1>
        <p className="text-muted-foreground">Bonjour {displayName}.</p>
      </header>

      {message && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {message}
        </p>
      )}

      {data && <StatCards data={data} />}

      <SentChart />

      {recent && <RecentTable rows={recent} />}
    </section>
  );
}
