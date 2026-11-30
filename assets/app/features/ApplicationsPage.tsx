import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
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
    <section aria-labelledby="titre-candidatures" className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 id="titre-candidatures">Candidatures</h1>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Rechercher">
            {({ id, describedBy }) => (
              <Input id={id} type="search" className="w-64" value={search} aria-describedby={describedBy} onChange={(event) => setSearch(event.target.value)} placeholder="Intitulé, entreprise, notes…" />
            )}
          </Field>
          <div role="group" aria-label="Affichage" className="inline-flex rounded-md border border-input bg-card p-0.5">
            <Button type="button" size="sm" aria-pressed={view === 'board'} variant={view === 'board' ? 'default' : 'ghost'} onClick={() => setView('board')}>
              Kanban
            </Button>
            <Button type="button" size="sm" aria-pressed={view === 'table'} variant={view === 'table' ? 'default' : 'ghost'} onClick={() => setView('table')}>
              Tableau
            </Button>
          </div>
          <Button variant="outline" asChild>
            <a href={`/api/applications/export.csv?${query.slice(1)}${showArchived ? '&archived=1' : ''}`}>
              <Download aria-hidden="true" />
              Exporter en CSV
            </a>
          </Button>
          <Button onClick={() => setCreating((current) => !current)}>
            <Plus aria-hidden="true" />
            {creating ? 'Fermer' : 'Nouvelle candidature'}
          </Button>
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <p role="alert" className="text-sm font-medium text-destructive">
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
        <Card role="dialog" aria-modal="false" aria-labelledby="titre-cloture" className="max-w-xl">
          <CardHeader>
            <CardTitle id="titre-cloture">Clôturer « {pending.request.application.title} »</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <p className="text-sm text-muted-foreground">Cette étape clôture la candidature : un motif est requis.</p>
            <Field label="Motif de clôture (obligatoire)">
              {({ id, describedBy }) => (
                <Select id={id} value={pending.reason} aria-describedby={describedBy} onChange={(event) => setPending({ ...pending, reason: event.target.value })}>
                  {CLOSING_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {label(reason)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  const current = pending;
                  setPending(null);
                  void performMove(current.request, current.reason);
                }}
              >
                Confirmer
              </Button>
              <Button variant="outline" onClick={() => setPending(null)}>
                Annuler
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {view === 'table' && (
        <label className="flex w-fit items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-primary" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} /> Afficher les archivées
        </label>
      )}

      {status === 'loading' && <p aria-busy="true" className="text-sm text-muted-foreground">Chargement…</p>}
      {status === 'ready' && view === 'board' && <KanbanBoard columns={columns} stages={stages} onRequestMove={handleRequestMove} />}
      {status === 'ready' && view === 'table' && <ApplicationTable rows={rows} />}
    </section>
  );
}

function ApplicationTable({ rows }: { rows: ApplicationSummary[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Aucune candidature ne correspond à ces critères.</p>;
  }
  return (
    <Table>
      <caption className="sr-only">Liste des candidatures</caption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Intitulé</TableHead>
          <TableHead scope="col">Entreprise</TableHead>
          <TableHead scope="col">Étape</TableHead>
          <TableHead scope="col">Statut</TableHead>
          <TableHead scope="col">Priorité</TableHead>
          <TableHead scope="col">Envoi</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>
              <Link to={`/candidatures/${row.id}`} className="font-semibold underline-offset-4 hover:underline">
                {row.title}
              </Link>
              {row.needsFollowUp && (
                <Badge variant="signal" className="ml-2">
                  À relancer
                </Badge>
              )}
            </TableCell>
            <TableCell>{row.company.name}</TableCell>
            <TableCell>{row.stage.label}</TableCell>
            <TableCell>{row.archived ? 'Archivée' : row.closed ? `Clôturée (${row.closingReason})` : categoryLabel(row.stage.category)}</TableCell>
            <TableCell>{label(row.priority)}</TableCell>
            <TableCell className="tabular-nums">{row.sentOn ?? (row.sentDateMissing ? 'Date manquante' : 'Non envoyée')}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
