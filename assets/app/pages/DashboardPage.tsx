import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiRequest } from '../api';
import { dayKey } from '../calendar';
import type { Agenda, AgendaEntry, ApplicationSummary, Dashboard, Page } from '../types';
import { Badge } from '@/components/ui/badge';
import { StatCards } from '@/components/admin/stat-cards';
import { SentChart } from '@/components/admin/sent-chart';
import { RecentTable } from '@/components/admin/recent-table';

/**
 * Premier écran : ce qui demande une action aujourd'hui, puis les indicateurs avec leurs dénominateurs,
 * la courbe des envois et les candidatures récentes. Structure reprise du gabarit MIT (voir NOTICE.md).
 */
export function DashboardPage({ displayName }: { displayName: string }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [today, setToday] = useState<Agenda | null>(null);
  const [recent, setRecent] = useState<ApplicationSummary[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const now = new Date();
    const from = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7));
    const to = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    apiRequest<Dashboard>('/api/dashboard')
      .then(setData)
      .catch((caught: unknown) => setMessage(caught instanceof ApiError ? caught.message : 'Chargement impossible.'));
    apiRequest<Agenda>(`/api/agenda?from=${from}&to=${to}`)
      .then(setToday)
      .catch(() => setToday(null));
    apiRequest<Page<ApplicationSummary>>('/api/applications?perPage=8&archived=0')
      .then((page) => setRecent(page.items ?? []))
      .catch(() => setRecent([]));
  }, []);

  const todayItems: AgendaEntry[] = [...(today?.overdue ?? []), ...(today?.items ?? []).filter((entry) => !entry.overdue)];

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

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <SentChart />

        <section aria-labelledby="titre-a-faire" className="grid content-start gap-3">
          <h2 id="titre-a-faire">À faire</h2>
          {!today && <p aria-busy="true" className="text-sm text-muted-foreground">Chargement…</p>}
          {today && todayItems.length === 0 && <p className="text-sm text-muted-foreground">Rien d’urgent. Les prochaines échéances sont dans l’agenda.</p>}
          <ul className="divide-y divide-border border-y border-border">
            {todayItems.map((entry) => (
              <li key={`${entry.kind}-${entry.id}`} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                <div className="grid gap-0.5">
                  <span className="font-medium">{entry.title}</span>
                  {entry.application && (
                    <Link to={`/candidatures/${entry.application.id}`} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
                      {entry.application.title}
                    </Link>
                  )}
                </div>
                {entry.overdue ? <Badge variant="signal">En retard</Badge> : <Badge variant="neutral">Aujourd’hui</Badge>}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {recent && <RecentTable rows={recent} />}
    </section>
  );
}
