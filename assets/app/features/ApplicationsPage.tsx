import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiRequest } from '../api';
import { Field } from '../components/Field';
import { categoryLabel, CLOSING_REASONS, closesApplication, label } from '../referential';
import type { ApplicationSummary, BoardColumn, Page, Stage } from '../types';
import { ApplicationForm } from './ApplicationForm';
import { KanbanBoard, type MoveRequest } from './KanbanBoard';

type View = 'board' | 'table';

interface PendingClosure {
  request: MoveRequest;
  reason: string;
}

/** Candidatures : Kanban et vue tableau, recherche, création (UC-05, UC-06, UC-13). */
export function ApplicationsPage() {
  const [view, setView] = useState<View>('board');
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [columns, setColumns] = useState<BoardColumn[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [rows, setRows] = useState<ApplicationSummary[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState<PendingClosure | null>(null);

  const query = search.trim() ? `&q=${encodeURIComponent(search.trim())}` : '';

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      if (view === 'board') {
        const [board, stageList] = await Promise.all([
          apiRequest<{ columns: BoardColumn[] }>(`/api/applications/board?${query.slice(1)}`),
          apiRequest<Stage[]>('/api/pipeline-stages'),
        ]);
        setColumns(board.columns);
        setStages(stageList.filter((stage) => stage.active));
      } else {
        const page = await apiRequest<Page<ApplicationSummary>>(`/api/applications?perPage=100&archived=${showArchived ? 1 : 0}${query}`);
        setRows(page.items);
      }
      setStatus('ready');
      setMessage(null);
    } catch (caught) {
      setStatus('error');
      setMessage(caught instanceof ApiError ? caught.message : 'Chargement impossible.');
    }
  }, [view, query, showArchived]);

  useEffect(() => {
    void load();
  }, [load]);

  async function performMove(request: MoveRequest, reason: string | null) {
    try {
      await apiRequest(`/api/applications/${request.application.id}/move`, {
        method: 'POST',
        body: { stageId: request.targetStageId, position: request.position, closingReason: reason },
      });
      const target = stages.find((stage) => stage.id === request.targetStageId);
      setAnnouncement(`« ${request.application.title} » déplacée vers « ${target?.label ?? 'l’étape choisie'} ».`);
      await load();
    } catch (caught) {
      setMessage(caught instanceof ApiError ? caught.message : 'Déplacement impossible. La carte a été remise à sa place.');
      await load();
    }
  }

  function handleRequestMove(request: MoveRequest) {
    const target = columns.find((column) => column.id === request.targetStageId);
    if (target && closesApplication(target.category)) {
      setPending({ request, reason: CLOSING_REASONS[0] });
      return;
    }
    void performMove(request, null);
  }

  return (
    <section aria-labelledby="titre-candidatures">
      <div className="toolbar">
        <h1 id="titre-candidatures">Candidatures</h1>
        <div className="toolbar-actions">
          <Field label="Rechercher">
            {({ id, describedBy }) => (
              <input id={id} type="search" value={search} aria-describedby={describedBy} onChange={(event) => setSearch(event.target.value)} placeholder="Intitulé, entreprise, notes…" />
            )}
          </Field>
          <div role="group" aria-label="Affichage" className="segmented">
            <button type="button" aria-pressed={view === 'board'} className={view === 'board' ? '' : 'secondary'} onClick={() => setView('board')}>
              Kanban
            </button>
            <button type="button" aria-pressed={view === 'table'} className={view === 'table' ? '' : 'secondary'} onClick={() => setView('table')}>
              Tableau
            </button>
          </div>
          <a className="button-link secondary" href={`/api/applications/export.csv?${query.slice(1)}${showArchived ? '&archived=1' : ''}`}>
            Exporter en CSV
          </a>
          <button type="button" onClick={() => setCreating((current) => !current)}>
            {creating ? 'Fermer' : 'Nouvelle candidature'}
          </button>
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <p role="alert" className="form-error">
          {message}
        </p>
      )}

      {creating && (
        <ApplicationForm
          mode="create"
          onCancel={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            setAnnouncement('Candidature créée.');
            void load();
          }}
        />
      )}

      {pending && (
        <section className="panel" aria-labelledby="titre-cloture" role="dialog" aria-modal="false">
          <h2 id="titre-cloture">Clôturer « {pending.request.application.title} »</h2>
          <p>Cette étape clôture la candidature : un motif est requis.</p>
          <label htmlFor="motif-cloture">Motif de clôture (obligatoire)</label>
          <select id="motif-cloture" value={pending.reason} onChange={(event) => setPending({ ...pending, reason: event.target.value })}>
            {CLOSING_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {label(reason)}
              </option>
            ))}
          </select>
          <div className="actions">
            <button type="button" onClick={() => { const current = pending; setPending(null); void performMove(current.request, current.reason); }}>
              Confirmer
            </button>
            <button type="button" className="secondary" onClick={() => setPending(null)}>
              Annuler
            </button>
          </div>
        </section>
      )}

      {view === 'table' && (
        <label className="checkbox">
          <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} /> Afficher les archivées
        </label>
      )}

      {status === 'loading' && <p aria-busy="true">Chargement…</p>}
      {status === 'ready' && view === 'board' && (
        <KanbanBoard columns={columns} stages={stages} onRequestMove={handleRequestMove} />
      )}
      {status === 'ready' && view === 'table' && <ApplicationTable rows={rows} />}
    </section>
  );
}

function ApplicationTable({ rows }: { rows: ApplicationSummary[] }) {
  if (rows.length === 0) {
    return <p className="empty">Aucune candidature ne correspond à ces critères.</p>;
  }
  return (
    <div className="table-wrap">
      <table>
        <caption className="sr-only">Liste des candidatures</caption>
        <thead>
          <tr>
            <th scope="col">Intitulé</th>
            <th scope="col">Entreprise</th>
            <th scope="col">Étape</th>
            <th scope="col">Statut</th>
            <th scope="col">Priorité</th>
            <th scope="col">Envoi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>
                <Link to={`/candidatures/${row.id}`}>{row.title}</Link>
              </td>
              <td>{row.company.name}</td>
              <td>{row.stage.label}</td>
              <td>
                {row.archived ? 'Archivée' : row.closed ? `Clôturée (${row.closingReason})` : categoryLabel(row.stage.category)}
              </td>
              <td>{label(row.priority)}</td>
              <td>{row.sentOn ?? (row.sentDateMissing ? 'Date manquante' : 'Non envoyée')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
