import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiRequest } from '../api';
import { formatRate, dayKey } from '../calendar';
import type { Agenda, AgendaEntry, Dashboard } from '../types';
import { Badge } from '@/components/ui/badge';

/**
 * Premier écran : ce qui demande une action aujourd'hui (relances, entretiens), puis les chiffres
 * avec leurs dénominateurs. Pas de cartes de KPI décoratives.
 */
export function DashboardPage({ displayName }: { displayName: string }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [today, setToday] = useState<Agenda | null>(null);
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
  }, []);

  const todayItems: AgendaEntry[] = [...(today?.overdue ?? []), ...(today?.items ?? []).filter((entry) => !entry.overdue)];

  return (
    <section aria-labelledby="titre-tableau" className="grid gap-10">
      <header className="grid gap-1">
        <h1 id="titre-tableau">Aujourd’hui</h1>
        <p className="text-muted-foreground">Bonjour {displayName}.</p>
      </header>

      {message && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {message}
        </p>
      )}

      <section aria-labelledby="titre-a-faire" className="grid gap-3">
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

      {data && (
        <section aria-labelledby="titre-chiffres" className="grid gap-4">
          <h2 id="titre-chiffres">Chiffres</h2>
          <p className="text-xs text-muted-foreground">
            Période d’envoi : du {data.period.from} au {data.period.to}.
          </p>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
            <Figure label="Candidatures actives" value={String(data.activeApplications)} note="Ni clôturées ni archivées" />
            <Figure label="Envoyées sur la période" value={String(data.sent.count)} note="Dénominateur des taux" />
            <Figure label="Taux de réponse" value={formatRate(data.sent.responseRate)} note={`${data.sent.responded} réponse(s) sur ${data.sent.count} envoi(s)`} />
            <Figure label="Taux d’entretien" value={formatRate(data.sent.interviewRate)} note={`${data.sent.withInterview} candidature(s) avec entretien sur ${data.sent.count}`} />
            <Figure label="Entretiens à venir" value={String(data.upcomingInterviews)} note="Planifiés, à partir de maintenant" />
            <Figure label="Relances dues" value={String(data.followUps.due)} note={`dont ${data.followUps.overdue} en retard`} signal={data.followUps.overdue > 0} />
            <Figure label="Propositions en cours" value={String(data.proposals?.live ?? 0)} note="Reçues, en négociation ou acceptées" />
          </dl>
        </section>
      )}
    </section>
  );
}

function Figure({ label, value, note, signal = false }: { label: string; value: string; note: string; signal?: boolean }) {
  return (
    <div className="grid gap-1 border-l-2 border-border pl-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={`font-serif text-3xl font-semibold tabular-nums ${signal ? 'text-signal' : ''}`}>{value}</dd>
      <dd className="text-xs text-muted-foreground">{note}</dd>
    </div>
  );
}
