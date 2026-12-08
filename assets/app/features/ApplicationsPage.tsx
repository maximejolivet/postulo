import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Maximize2, Minimize2, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Briefcase, Eye } from 'lucide-react';
import { PageHeader } from '@/components/admin/page-header';
import { ViewSwitch, usePersistedView } from '@/components/admin/view-switch';
import { PropertyList, SidePanel } from '@/components/admin/side-panel';
import { Badge } from '@astryxdesign/core/Badge';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { RouterLink } from '@/components/admin/router-link';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { ApiError, apiRequest } from '../api';
import { categoryLabel, CLOSING_REASONS, closesApplication, label } from '../referential';
import type { ApplicationSummary, BoardColumn, Page, Stage } from '../types';
import { ApplicationForm } from './ApplicationForm';
import { KanbanBoard, type MoveRequest } from './KanbanBoard';

type View = 'board' | 'cards' | 'table';
const VIEWS: readonly View[] = ['board', 'cards', 'table'];

interface PendingClosure {
  request: MoveRequest;
  reason: string;
}

/**
 * Candidatures (UC-05, UC-06, UC-13). Structure : résumé, barre d'outils (recherche, affichage, actions),
 * puis le Kanban ou le tableau. La clôture passe par une boîte de dialogue modale (BR-19).
 */
export function ApplicationsPage() {
  const [view, setView] = usePersistedView<View>('postulo.view.candidatures', 'board', VIEWS);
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
  const [fullscreen, setFullscreen] = useState(false);

  // Échap quitte le plein écran du Kanban.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  const trimmedSearch = search.trim();
  const query = trimmedSearch ? `&q=${encodeURIComponent(trimmedSearch)}` : '';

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
        const [page, board] = await Promise.all([
          apiRequest<Page<ApplicationSummary>>(`/api/applications?perPage=100&archived=${showArchived ? 1 : 0}${query}`),
          apiRequest<{ columns: BoardColumn[] }>('/api/applications/board'),
        ]);
        setRows(page.items);
        setColumns(board.columns);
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

  // Résumé calculé à partir du pipeline complet (sans recherche) : indicateurs stables.
  const summary = useMemo(() => {
    const all = columns.flatMap((column) => column.applications);
    const open = columns.filter((column) => column.category === 'ouverte').reduce((total, column) => total + column.applications.length, 0);
    const toFollow = all.filter((application) => application.needsFollowUp).length;
    return { total: all.length, open, toFollow };
  }, [columns]);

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

  const exportHref = `/api/applications/export.csv?${[trimmedSearch ? `q=${encodeURIComponent(trimmedSearch)}` : '', showArchived ? 'archived=1' : ''].filter(Boolean).join('&')}`;

  return (
    <section aria-labelledby="titre-candidatures" className="grid min-w-0 gap-6">
      <PageHeader
        id="titre-candidatures"
        title="Candidatures"
        icon={Briefcase}
        lead={
          status === 'ready' ? (
            <>
              <span className="font-medium text-foreground">{summary.open}</span> en cours · <span className="font-medium text-foreground">{summary.total}</span> au total ·{' '}
              <span className={summary.toFollow > 0 ? 'font-medium text-signal' : 'font-medium text-foreground'}>{summary.toFollow} à relancer</span>
            </>
          ) : undefined
        }
      />

      <div className="flex min-w-0 flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-3 pr-6">
        <div className="w-72">
          <TextInput label="Rechercher" type="search" startIcon="search" value={search} onChange={setSearch} placeholder="Intitulé, entreprise, notes…" />
        </div>
        <ViewSwitch
          label="Affichage"
          value={view}
          onChange={setView}
          options={[
            { value: 'board', label: 'Kanban' },
            { value: 'cards', label: 'Cartes' },
            { value: 'table', label: 'Tableau' },
          ]}
        />
        {view !== 'board' && (
          <CheckboxInput label="Archivées" value={showArchived} onChange={setShowArchived} />
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {view === 'board' && (
            <ToggleButton
              size="sm"
              icon={fullscreen ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
              label={fullscreen ? 'Quitter le plein écran' : 'Plein écran'}
              isPressed={fullscreen}
              onPressedChange={() => setFullscreen((current) => !current)}
            />
          )}
          <Button variant="secondary" size="sm" href={exportHref} icon={<Download aria-hidden="true" />} label="Exporter en CSV" />
          <Button variant="primary" size="sm" icon={<Plus aria-hidden="true" />} onClick={() => setCreating((current) => !current)} label={creating ? 'Fermer' : 'Nouvelle candidature'} />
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

      {status === 'loading' && <Text type="supporting" display="block" aria-busy="true">Chargement…</Text>}
      {status === 'ready' && view === 'board' && (
        <div className={fullscreen ? 'fixed inset-0 z-40 flex flex-col gap-4 overflow-hidden bg-background p-4 md:p-6' : 'min-w-0'} role={fullscreen ? 'dialog' : undefined} aria-modal={fullscreen ? 'true' : undefined} aria-label={fullscreen ? 'Pipeline en plein écran' : undefined}>
          {fullscreen && (
            <div className="flex items-center justify-between gap-2">
              <Heading level={2}>Pipeline des candidatures</Heading>
              <ToggleButton size="sm" icon={<Minimize2 aria-hidden="true" />} label="Quitter le plein écran" isPressed onPressedChange={() => setFullscreen(false)} />
            </div>
          )}
          <div className={fullscreen ? 'min-h-0 flex-1 overflow-auto' : 'min-w-0'}>
            <KanbanBoard columns={columns} stages={stages} onRequestMove={handleRequestMove} />
          </div>
        </div>
      )}
      {status === 'ready' && view === 'cards' && <ApplicationCards rows={rows} />}
      {status === 'ready' && view === 'table' && <ApplicationTable rows={rows} />}

      <Dialog isOpen={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        {pending && (
          <>
            <DialogHeader
              title={`Clôturer « ${pending.request.application.title} »`}
              subtitle="Cette étape clôture la candidature : un motif est requis. La candidature reste consultable dans son historique."
              onOpenChange={(open) => !open && setPending(null)}
            />
            <div className="grid gap-4">
              <Selector
                label="Motif de clôture (obligatoire)"
                options={CLOSING_REASONS.map((reason) => ({ value: reason, label: label(reason) }))}
                value={pending.reason || undefined}
                onChange={(v) => setPending({ ...pending, reason: (v ?? '') })}
              />
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setPending(null)} label="Annuler" />
                <Button
                  variant="primary"
                  label="Confirmer"
                  onClick={() => {
                    const current = pending;
                    setPending(null);
                    void performMove(current.request, current.reason);
                  }}
                />
              </div>
            </div>
          </>
        )}
      </Dialog>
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
          <TableHeaderCell scope="col">Intitulé</TableHeaderCell>
          <TableHeaderCell scope="col">Entreprise</TableHeaderCell>
          <TableHeaderCell scope="col">Étape</TableHeaderCell>
          <TableHeaderCell scope="col">Statut</TableHeaderCell>
          <TableHeaderCell scope="col">Priorité</TableHeaderCell>
          <TableHeaderCell scope="col">Envoi</TableHeaderCell>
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
                <span className="ml-2">
                  <Badge variant="warning" label="À relancer" />
                </span>
              )}
            </TableCell>
            <TableCell>{row.company.name}</TableCell>
            <TableCell>{row.stage.label}</TableCell>
            <TableCell>{row.archived ? 'Archivée' : row.closed ? `Clôturée (${row.closingReason})` : categoryLabel(row.stage.category)}</TableCell>
            <TableCell>{label(row.priority)}</TableCell>
            <TableCell><span className="tabular-nums">{row.sentOn ?? (row.sentDateMissing ? 'Date manquante' : 'Non envoyée')}</span></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function ApplicationCards({ rows }: { rows: ApplicationSummary[] }) {
  const [selected, setSelected] = useState<ApplicationSummary | null>(null);
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Aucune candidature ne correspond à ces critères.</p>;
  }
  return (
    <>
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Candidatures">
      {rows.map((row) => (
        <li key={row.id}>
          <article className="h-full">
            <Card padding={5} height="100%">
              <div className="grid h-full content-start gap-3">
                <div className="flex items-start justify-between gap-2">
                  <Heading level={2}>
                    <Link to={`/candidatures/${row.id}`} className="underline-offset-4 hover:underline">
                      {row.title}
                    </Link>
                  </Heading>
                  {row.needsFollowUp && <Badge variant="warning" label="À relancer" />}
                </div>
                <Text type="supporting" display="block">{row.company.name}</Text>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="neutral" label={row.stage.label} />
                  <Badge variant="neutral" label={label(row.origin)} />
                  {row.priority === 'haute' && <Badge variant="neutral" label="Priorité haute" />}
                  {row.archived && <Badge variant="neutral" label="Archivée" />}
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
                  <span className="tabular-nums">{row.sentOn ? `Envoyée le ${row.sentOn}` : row.sentDateMissing ? 'Date d’envoi manquante' : 'Non envoyée'}</span>
                  <Button variant="ghost" isIconOnly icon={<Eye aria-hidden="true" />} onClick={() => setSelected(row)} aria-haspopup="dialog" label={`Voir ${row.title}`} />
                </div>
              </div>
            </Card>
          </article>
        </li>
      ))}
    </ul>
    <SidePanel
      open={selected !== null}
      onClose={() => setSelected(null)}
      title={selected?.title ?? ''}
      description={selected ? `${selected.company.name} · ${selected.stage.label}` : undefined}
      footer={
        selected ? (
          <Button variant="primary" href={`/candidatures/${selected.id}`} as={RouterLink} label="Ouvrir la fiche complète" />
        ) : undefined
      }
    >
      {selected && (
        <PropertyList
          items={[
            { label: 'Entreprise', value: selected.company.name },
            { label: 'Client final', value: selected.endClientCompany?.name ?? '—' },
            { label: 'Étape', value: selected.stage.label },
            { label: 'Statut', value: selected.archived ? 'Archivée' : selected.closed ? `Clôturée : ${label(selected.closingReason ?? '')}` : 'Active' },
            { label: 'Origine', value: label(selected.origin) },
            { label: 'Canal', value: selected.channel },
            { label: 'Mode de recrutement', value: label(selected.recruitmentMode) },
            { label: 'Priorité', value: label(selected.priority) },
            { label: 'Date d’envoi', value: selected.sentOn ?? (selected.sentDateMissing ? 'Manquante' : 'Non envoyée') },
            { label: 'Relance', value: selected.needsFollowUp ? 'À relancer' : 'Aucune relance due' },
          ]}
        />
      )}
    </SidePanel>
    </>
  );
}
