import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiRequest } from '../api';
import { buildMonthGrid, dayKey, entryDay } from '../calendar';
import type { Agenda, AgendaEntry } from '../types';
import { Button } from '@/components/ui/button';

type View = 'list' | 'calendar';

/** Date lisible : jour pour les tâches et tests, date et heure (Paris) pour les entretiens. */
function formatWhen(entry: AgendaEntry): string {
  if (!entry.date) {
    return '—';
  }
  if (entry.kind === 'interview') {
    return new Date(entry.date).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium', timeStyle: 'short' });
  }
  return entry.date;
}

/** Agenda : liste des échéances à venir et en retard, ou calendrier mensuel (UC-17). */
export function AgendaPage() {
  const [view, setView] = useState<View>('list');
  const [anchor, setAnchor] = useState(() => new Date());
  const [agenda, setAgenda] = useState<Agenda | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const grid = buildMonthGrid(anchor);
    const from = dayKey(grid[0] as Date);
    const to = dayKey(grid[41] as Date);
    apiRequest<Agenda>(`/api/agenda?from=${from}&to=${to}`)
      .then((data) => {
        setAgenda(data);
        setMessage(null);
      })
      .catch((caught: unknown) => setMessage(caught instanceof ApiError ? caught.message : 'Chargement impossible.'));
  }, [anchor]);

  const byDay = useMemo(() => {
    const map = new Map<string, AgendaEntry[]>();
    for (const entry of agenda?.items ?? []) {
      const key = entryDay(entry.date);
      if (key) {
        map.set(key, [...(map.get(key) ?? []), entry]);
      }
    }
    return map;
  }, [agenda]);

  const grid = buildMonthGrid(anchor);
  const monthLabel = anchor.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const todayKey = dayKey(new Date());

  return (
    <section className="grid gap-6" aria-labelledby="titre-agenda">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 id="titre-agenda">Agenda</h1>
        <div role="group" aria-label="Affichage" className="inline-flex rounded-md border border-input bg-card p-0.5">
          <Button type="button" aria-pressed={view === 'list'} variant={view === 'list' ? 'default' : 'outline'} onClick={() => setView('list')}>
            Liste
          </Button>
          <Button type="button" aria-pressed={view === 'calendar'} variant={view === 'calendar' ? 'default' : 'outline'} onClick={() => setView('calendar')}>
            Calendrier
          </Button>
        </div>
      </div>
      {message && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {message}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1))}>
          Mois précédent
        </Button>
        <span aria-live="polite" className="min-w-40 text-center font-semibold capitalize">
          {monthLabel}
        </span>
        <Button type="button" variant="outline" onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1))}>
          Mois suivant
        </Button>
      </div>

      {view === 'list' && agenda && (
        <>
          <section aria-labelledby="titre-retard" className="grid gap-3 rounded-lg border border-border bg-card p-5">
            <h2 id="titre-retard">En retard</h2>
            {agenda.overdue.length === 0 ? (
              <p className="text-sm text-muted-foreground">Rien en retard.</p>
            ) : (
              <ul>
                {agenda.overdue.map((entry) => (
                  <li key={`${entry.kind}-${entry.id}`}>
                    <strong>{entry.title}</strong><span className="text-muted-foreground">échéance {entry.date}</span><span className="font-semibold text-signal">En retard</span>
                    {entry.application && <Link to={`/candidatures/${entry.application.id}`} className="underline-offset-4 hover:underline">{entry.application.title}</Link>}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="titre-periode" className="grid gap-3 rounded-lg border border-border bg-card p-5">
            <h2 id="titre-periode">À venir</h2>
            {agenda.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune échéance sur cette période.</p>
            ) : (
              <ul>
                {agenda.items.filter((entry) => !entry.overdue).map((entry) => (
                  <li key={`${entry.kind}-${entry.id}`}>
                    <time dateTime={entry.date ?? undefined} className="tabular-nums text-muted-foreground">{formatWhen(entry)}</time><span>{entry.title}</span>
                    {entry.application && <Link to={`/candidatures/${entry.application.id}`} className="underline-offset-4 hover:underline">{entry.application.title}</Link>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {view === 'calendar' && (
        <table className="w-full table-fixed text-sm" aria-label={`Calendrier de ${monthLabel}`}>
          <thead>
            <tr>
              {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((day) => (
                <th key={day} scope="col">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 6 }, (_, week) => (
              <tr key={week}>
                {grid.slice(week * 7, week * 7 + 7).map((day) => {
                  const key = dayKey(day);
                  const entries = byDay.get(key) ?? [];
                  const outside = day.getMonth() !== anchor.getMonth();
                  return (
                    <td key={key} className={outside ? 'outside' : undefined} aria-current={key === todayKey ? 'date' : undefined}>
                      <span className="font-semibold tabular-nums">{day.getDate()}</span>
                      <ul>
                        {entries.map((entry) => (
                          <li key={`${entry.kind}-${entry.id}`}>
                            {entry.title}
                            {entry.overdue && <span className="text-sm font-semibold text-signal"> (en retard)</span>}
                          </li>
                        ))}
                      </ul>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
