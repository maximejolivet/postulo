import { useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { formatRate } from '../calendar';
import type { Dashboard } from '../types';

/** Tableau de bord (UC-12) : indicateurs et dénominateurs explicites. Un dénominateur nul affiche « — ». */
export function DashboardPage({ displayName }: { displayName: string }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<Dashboard>('/api/dashboard')
      .then(setData)
      .catch((caught: unknown) => setMessage(caught instanceof ApiError ? caught.message : 'Chargement impossible.'));
  }, []);

  return (
    <section aria-labelledby="titre-tableau">
      <h1 id="titre-tableau">Tableau de bord</h1>
      <p>Bonjour {displayName}.</p>
      {message && (
        <p role="alert" className="form-error">
          {message}
        </p>
      )}
      {!data && !message && <p aria-busy="true">Chargement…</p>}
      {data && (
        <>
          <p className="hint">
            Période d’envoi : du {data.period.from} au {data.period.to} (90 derniers jours).
          </p>
          <div className="kpis">
            <Kpi label="Candidatures actives" value={String(data.activeApplications)} note="Ni clôturées ni archivées" />
            <Kpi label="Envoyées sur la période" value={String(data.sent.count)} note="Dénominateur des taux ci-dessous" />
            <Kpi label="Taux de réponse" value={formatRate(data.sent.responseRate)} note={`${data.sent.responded} réponse(s) sur ${data.sent.count} envoi(s)`} />
            <Kpi label="Taux d’entretien" value={formatRate(data.sent.interviewRate)} note={`${data.sent.withInterview} candidature(s) avec entretien sur ${data.sent.count}`} />
            <Kpi label="Entretiens à venir" value={String(data.upcomingInterviews)} note="Planifiés, à partir de maintenant" />
            <Kpi label="Relances dues" value={String(data.followUps.due)} note={`dont ${data.followUps.overdue} en retard`} />
            <Kpi label="Propositions en cours" value={String(data.proposals?.live ?? 0)} note="Reçues, en négociation ou acceptées" />
          </div>
        </>
      )}
    </section>
  );
}

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <article className="kpi">
      <h2>{label}</h2>
      <p className="kpi-value">{value}</p>
      <p className="hint">{note}</p>
    </article>
  );
}
