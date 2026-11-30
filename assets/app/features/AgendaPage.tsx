import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiRequest } from '../api';
import { buildMonthGrid, dayKey, entryDay } from '../calendar';
import type { Agenda, AgendaEntry } from '../types';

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
    <section aria-labelledby="titre-agenda">
      <div className="toolbar">
        <h1 id="titre-agenda">Agenda</h1>
        <div role="group" aria-label="Affichage" className="segmented">
          <button type="button" aria-pressed={view === 'list'} className={view === 'list' ? '' : 'secondary'} onClick={() => setView('list')}>
            Liste
          </button>
          <button type="button" aria-pressed={view === 'calendar'} className={view === 'calendar' ? '' : 'secondary'} onClick={() => setView('calendar')}>
            Calendrier
          </button>
        </div>
      </div>
      {message && (
        <p role="alert" className="form-error">
          {message}
        </p>
      )}

      <div className="actions">
        <button type="button" className="secondary" onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1))}>
          Mois précédent
        </button>
        <span aria-live="polite" className="month-label">
          {monthLabel}
        </span>
        <button type="button" className="secondary" onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1))}>
          Mois suivant
        </button>
      </div>

      {view === 'list' && agenda && (
        <>
          <section aria-labelledby="titre-retard" className="panel">
            <h2 id="titre-retard">En retard</h2>
            {agenda.overdue.length === 0 ? (
              <p className="empty">Rien en retard.</p>
            ) : (
              <ul>
                {agenda.overdue.map((entry) => (
                  <li key={`${entry.kind}-${entry.id}`}>
                    <strong>{entry.title}</strong> · échéance {entry.date} <span className="warning">· En retard</span>
                    {entry.application && <> · <Link to={`/candidatures/${entry.application.id}`}>{entry.application.title}</Link></>}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="titre-periode" className="panel">
            <h2 id="titre-periode">À venir</h2>
            {agenda.items.length === 0 ? (
              <p className="empty">Aucune échéance sur cette période.</p>
            ) : (
              <ul>
                {agenda.items.filter((entry) => !entry.overdue).map((entry) => (
                  <li key={`${entry.kind}-${entry.id}`}>
                    <time dateTime={entry.date ?? undefined}>{formatWhen(entry)}</time> · {entry.title}
                    {entry.application && <> · <Link to={`/candidatures/${entry.application.id}`}>{entry.application.title}</Link></>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {view === 'calendar' && (
        <table className="calendar" aria-label={`Calendrier de ${monthLabel}`}>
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
                      <span className="day-number">{day.getDate()}</span>
                      <ul>
                        {entries.map((entry) => (
                          <li key={`${entry.kind}-${entry.id}`}>
                            {entry.title}
                            {entry.overdue && <span className="warning"> (en retard)</span>}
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
