import { type FormEvent, useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Check, Download, Maximize2, Minimize2, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Briefcase, Eye } from 'lucide-react';
import { PageHeader } from '@/components/admin/page-header';
import { ViewSwitch, usePersistedView } from '@/components/admin/view-switch';
import { PropertyList, SidePanel } from '@/components/admin/side-panel';
import { Badge, BADGE_VARIANTS, type BadgeVariant } from '@/components/ui/surfaces';
import { PaginationNav, usePagination } from '@/components/ui/pagination';
import { Card } from '@/components/ui/surfaces';
import { Heading } from '@/components/ui/typography';
import { Text } from '@/components/ui/typography';
import { Button, buttonClassName } from '@/components/ui/button';
import { ToggleButton } from '@/components/ui/button';
import { TextInput } from '@/components/ui/fields';
import { Selector } from '@/components/ui/fields';
import { Dialog } from '@/components/ui/overlays';
import { nextSort, SortableHeaderCell, sortRows, type SortState, type SortValue, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@/components/ui/table';
import { ApiError, apiRequest } from '../api';
import { applicationStatusLabel, CLOSING_REASONS, closesApplication, label, ORIGINS, originTag, PRIORITIES, priorityTag, stageTag, statusTag } from '../referential';
import type { ApplicationSummary, BoardColumn, Page, Stage } from '../types';
import { ApplicationForm } from './ApplicationForm';
import { CompanyName } from './CompanyName';
import { EMPTY_VALUE } from '@/components/admin/empty-value';
import { KanbanBoard, type MoveRequest } from './KanbanBoard';

import { formatDate } from '@/lib/dates';
import { cn } from '@/lib/utils';
type View = 'board' | 'cards' | 'table';
const VIEWS: readonly View[] = ['board', 'cards', 'table'];

/** Charge toutes les pages du serveur (plafonnées à 100 par requête) pour que tri et pagination portent sur l'ensemble. */
async function fetchAllApplications(archived: boolean, query: string): Promise<ApplicationSummary[]> {
  const all: ApplicationSummary[] = [];
  let nextPage = 1;
  let total = Number.POSITIVE_INFINITY;
  while (all.length < total) {
    const response = await apiRequest<Page<ApplicationSummary>>(`/api/applications?perPage=100&page=${nextPage}&archived=${archived ? 1 : 0}${query}`);
    all.push(...response.items);
    total = response.total;
    nextPage += 1;
    if (response.items.length === 0) break;
  }
  return all;
}

const APPLICATION_PAGE_SIZE = 100;

interface PendingClosure {
  request: MoveRequest;
  reason: string;
}

/**
 * Candidatures (UC-05, UC-06, UC-13). Structure : résumé, barre d'outils (recherche, affichage, actions),
 * puis le Kanban ou le tableau. La clôture passe par une boîte de dialogue modale (BR-19).
 */
export function ApplicationsPage() {
  const [view, setView] = usePersistedView<View>('postulo.view.candidatures', 'table', VIEWS);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [filters, setFilters] = useState<ApplicationFilters>(NO_FILTERS);
  const [columns, setColumns] = useState<BoardColumn[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [rows, setRows] = useState<ApplicationSummary[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState<PendingClosure | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  // Filtres avancés repliés par défaut ; le bouton affiche combien sont actifs.
  const [showFilters, setShowFilters] = useState(false);
  // Sélection pour les actions groupées (vue tableau uniquement).
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkPriority, setBulkPriority] = useState('');

  // Échap quitte le plein écran du Kanban.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  // La recherche ne relance le chargement qu'après une courte pause de saisie.
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  const trimmedSearch = debouncedSearch.trim();
  const query = trimmedSearch ? `&q=${encodeURIComponent(trimmedSearch)}` : '';

  const load = useCallback(async () => {
    // Les données déjà affichées restent visibles pendant un rechargement.
    setStatus((current) => (current === 'ready' ? 'ready' : 'loading'));
    try {
      if (view === 'board') {
        const [board, stageList] = await Promise.all([
          apiRequest<{ columns: BoardColumn[] }>(`/api/applications/board?${query.slice(1)}`),
          apiRequest<Stage[]>('/api/pipeline-stages'),
        ]);
        setColumns(board.columns);
        setStages(stageList.filter((stage) => stage.active));
      } else {
        const [allRows, board] = await Promise.all([
          fetchAllApplications(showArchived, query),
          apiRequest<{ columns: BoardColumn[] }>('/api/applications/board'),
        ]);
        setRows(allRows);
        setColumns(board.columns);
      }
      setStatus('ready');
      setMessage(null);
    } catch (caught) {
      setStatus((current) => (current === 'ready' ? 'ready' : 'error'));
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
  // Filtres appliqués côté client, aux trois vues (tableau, cartes, Kanban) à partir des données chargées.
  const filtersActive = hasActiveFilters(filters);
  const visibleRows = rows.filter((row) => matchesFilters(row, filters));
  const visibleColumns = columns.map((column) => ({ ...column, applications: column.applications.filter((app) => matchesFilters(app, filters)) }));
  // Clé stable des critères : la pagination revient à la page 1 quand l'un d'eux change.
  const listKey = JSON.stringify([filters, trimmedSearch, showArchived]);
  const noneAtAll = summary.total === 0 && trimmedSearch === '' && !showArchived && !filtersActive;
  // Changer de critères ou de vue vide la sélection : elle ne doit pas viser des lignes masquées.
  useEffect(() => setSelected(new Set()), [listKey, view]);
  const currentQuery = encodeFilters(search, filters, showArchived);

  /** Applique un filtre enregistré : remplace recherche, filtres et archives. */
  function applyQuery(query: string) {
    const params = new URLSearchParams(query);
    const q = params.get('q') ?? '';
    setSearch(q);
    setDebouncedSearch(q);
    setFilters({
      stage: params.get('stage') ?? '',
      status: params.get('status') ?? '',
      priority: params.get('priority') ?? '',
      origin: params.get('origin') ?? '',
      followUpOnly: params.get('relance') === '1',
    });
    setShowArchived(params.get('archived') === '1');
  }

  function toggleSelected(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllSelected(ids: string[], on: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  async function runBulk(action: 'archive' | 'restore' | 'priority', priority?: string) {
    const ids = [...selected];
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      const result = await apiRequest<{ updated: number }>('/api/applications/bulk', {
        method: 'POST',
        body: { ids, action, ...(priority ? { priority } : {}) },
      });
      setSelected(new Set());
      setBulkPriority('');
      setAnnouncement(`${result.updated} candidature${result.updated > 1 ? 's' : ''} mise${result.updated > 1 ? 's' : ''} à jour.`);
      await load();
    } catch (caught) {
      setMessage(caught instanceof ApiError ? caught.message : 'Action groupée impossible.');
    } finally {
      setBulkBusy(false);
    }
  }
  const advancedFilterCount = [filters.status, filters.priority, filters.origin].filter(Boolean).length + (filters.followUpOnly ? 1 : 0) + (view !== 'board' && showArchived ? 1 : 0);
  const shownCount = view === 'board' ? visibleColumns.reduce((total, column) => total + column.applications.length, 0) : visibleRows.length;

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

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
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
          <Button variant="primary" size="sm" icon={<Plus aria-hidden="true" />} onClick={() => setCreating(true)} label="Nouvelle candidature" />
        </div>
      </div>

      <section aria-label="Recherche et filtres" className="grid min-w-0 gap-4 rounded-xl border border-border bg-card p-4">
        <div className="flex min-w-0 flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <TextInput label="Rechercher" type="search" startIcon={<Search aria-hidden="true" />} value={search} onChange={setSearch} placeholder="Intitulé, entreprise, notes…" />
          </div>
          <ToggleButton
            size="md"
            icon={<SlidersHorizontal aria-hidden="true" />}
            label={advancedFilterCount > 0 ? `Filtres (${advancedFilterCount})` : 'Filtres'}
            isPressed={showFilters}
            onPressedChange={setShowFilters}
          />
          <div className="w-56">
            <Selector label="Étape" options={[{ value: '', label: 'Toutes' }, ...stages.map((stage) => ({ value: stage.id, label: stage.label }))]} value={filters.stage} onChange={(value) => setFilters({ ...filters, stage: value ?? '' })} />
          </div>
        </div>
        {showFilters && (
          <div id="filtres-avances" className="grid gap-3">
            <FilterChips label="Statut" options={STATUS_CHIPS} value={filters.status} onChange={(value) => setFilters({ ...filters, status: value })} />
            <FilterChips label="Priorité" options={PRIORITY_CHIPS} value={filters.priority} onChange={(value) => setFilters({ ...filters, priority: value })} />
            <FilterChips label="Type" options={ORIGIN_CHIPS} value={filters.origin} onChange={(value) => setFilters({ ...filters, origin: value })} />
            <FilterChips label="Relance" options={FOLLOW_UP_CHIPS} value={filters.followUpOnly ? 'relance' : ''} onChange={(value) => setFilters({ ...filters, followUpOnly: value === 'relance' })} />
            {view !== 'board' && <FilterChips label="Archives" options={ARCHIVE_CHIPS} value={showArchived ? 'archivees' : ''} onChange={(value) => setShowArchived(value === 'archivees')} />}
            <SavedFiltersBar query={currentQuery} onApply={applyQuery} onAnnounce={setAnnouncement} />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm text-muted-foreground">
          <span>
            {shownCount} candidature{shownCount > 1 ? 's' : ''} affichée{shownCount > 1 ? 's' : ''}
            {(filtersActive || trimmedSearch !== '') && !showArchived ? ` sur ${summary.total}` : ''}
          </span>
          {filtersActive && <Button variant="secondary" size="sm" onClick={() => setFilters(NO_FILTERS)} label="Effacer les filtres" />}
        </div>
      </section>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm font-medium text-destructive">
          <span>{message}</span>
          <Button variant="secondary" size="sm" onClick={() => void load()} label="Réessayer" />
        </div>
      )}

      <SidePanel open={creating} onClose={() => setCreating(false)} title="Nouvelle candidature">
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
      </SidePanel>

      {view === 'table' && selected.size > 0 && (
        <section aria-label="Actions groupées" className="flex flex-wrap items-end gap-3 rounded-xl border border-primary/40 bg-card p-4">
          <p className="self-center text-sm font-medium">
            {selected.size} sélectionnée{selected.size > 1 ? 's' : ''}
          </p>
          {showArchived ? (
            <Button variant="secondary" size="sm" isDisabled={bulkBusy} onClick={() => void runBulk('restore')} label="Restaurer" />
          ) : (
            <Button variant="secondary" size="sm" isDisabled={bulkBusy} onClick={() => void runBulk('archive')} label="Archiver" />
          )}
          <div className="w-44">
            <Selector label="Priorité à appliquer" options={[{ value: '', label: 'Choisir' }, ...PRIORITIES.map((value) => ({ value, label: label(value) }))]} value={bulkPriority} onChange={(value) => setBulkPriority(value ?? '')} />
          </div>
          <Button variant="secondary" size="sm" isDisabled={bulkBusy || bulkPriority === ''} onClick={() => void runBulk('priority', bulkPriority)} label="Appliquer la priorité" />
          <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())} label="Tout désélectionner" />
        </section>
      )}
      {status === 'loading' && <ListSkeleton />}
      {status === 'ready' && view === 'board' && (
        <div className={fullscreen ? 'fixed inset-0 z-40 flex flex-col gap-4 overflow-hidden bg-background p-4 md:p-6' : 'min-w-0'} role={fullscreen ? 'dialog' : undefined} aria-modal={fullscreen ? 'true' : undefined} aria-label={fullscreen ? 'Pipeline en plein écran' : undefined}>
          {fullscreen && (
            <div className="flex items-center justify-between gap-2">
              <Heading level={2}>Pipeline des candidatures</Heading>
              <ToggleButton size="sm" icon={<Minimize2 aria-hidden="true" />} label="Quitter le plein écran" isPressed onPressedChange={() => setFullscreen(false)} />
            </div>
          )}
          <div className={fullscreen ? 'min-h-0 flex-1 overflow-auto' : 'min-w-0'}>
            <KanbanBoard columns={visibleColumns} stages={stages} onRequestMove={handleRequestMove} />
          </div>
        </div>
      )}
      {status === 'ready' && view === 'cards' && <ApplicationCards rows={visibleRows} noneAtAll={noneAtAll} onCreate={() => setCreating(true)} resetKey={listKey} />}
      {status === 'ready' && view === 'table' && (
        <ApplicationTable rows={visibleRows} noneAtAll={noneAtAll} onCreate={() => setCreating(true)} resetKey={listKey} selectedIds={selected} onToggle={toggleSelected} onToggleAll={toggleAllSelected} />
      )}

      <Dialog isOpen={pending !== null} onOpenChange={(open) => !open && setPending(null)} label="Clôture de la candidature">
        {pending && (
          <>
            <div className="grid gap-1">
              <Heading level={2}>{`Clôturer « ${pending.request.application.title} »`}</Heading>
              <Text tone="secondary">Cette étape clôture la candidature : un motif est requis. La candidature reste consultable dans son historique.</Text>
            </div>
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

export interface ApplicationFilters {
  stage: string;
  status: string;
  priority: string;
  origin: string;
  followUpOnly: boolean;
}

export const NO_FILTERS: ApplicationFilters ={ stage: '', status: '', priority: '', origin: '', followUpOnly: false };

interface ChipOption {
  value: string;
  label: string;
  tone: BadgeVariant;
}

const STATUS_CHIPS: ChipOption[] = [
  { value: 'ouverte', label: 'Ouverte', tone: 'accent' },
  { value: 'clôturée', label: 'Clôturée', tone: 'neutral' },
];
const PRIORITY_CHIPS: ChipOption[] = PRIORITIES.map((priority) => ({ value: priority, label: label(priority), tone: priorityTag(priority) }));
const ORIGIN_CHIPS: ChipOption[] = ORIGINS.map((origin) => ({ value: origin, label: label(origin), tone: originTag(origin) }));
const FOLLOW_UP_CHIPS: ChipOption[] = [{ value: 'relance', label: 'À relancer', tone: 'warning' }];
const ARCHIVE_CHIPS: ChipOption[] = [{ value: 'archivees', label: 'Archivées', tone: 'neutral' }];

/**
 * Une ligne de puces : choix unique, un second clic retire le filtre. La puce active reçoit la couleur de son
 * étiquette et une coche, pour que l'état ne repose pas sur la couleur seule.
 */
function FilterChips({ label: groupLabel, options, value, onChange }: { label: string; options: ChipOption[]; value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="grid gap-2 sm:grid-cols-[6.5rem_1fr] sm:items-center">
      <span id={id} className="text-sm font-medium text-muted-foreground">
        {groupLabel}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(active ? '' : option.value)}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                active ? cn(BADGE_VARIANTS[option.tone], 'ring-1 ring-current') : 'border border-border text-muted-foreground hover:text-foreground',
              )}
            >
              {active && <Check aria-hidden="true" className="size-3.5" />}
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}


function hasActiveFilters(filters: ApplicationFilters): boolean {
  return filters.stage !== '' || filters.status !== '' || filters.priority !== '' || filters.origin !== '' || filters.followUpOnly;
}

/** Une candidature passe si elle respecte chaque filtre renseigné (« Tous » ne filtre rien). */
export function matchesFilters(app: ApplicationSummary, filters: ApplicationFilters): boolean {
  if (filters.stage && app.stage.id !== filters.stage) return false;
  if (filters.priority && app.priority !== filters.priority) return false;
  if (filters.origin && app.origin !== filters.origin) return false;
  if (filters.followUpOnly && !app.needsFollowUp) return false;
  if (filters.status === 'ouverte' && (app.closed || app.archived)) return false;
  if (filters.status === 'clôturée' && (!app.closed || app.archived)) return false;
  return true;
}

const PRIORITY_RANK: Record<string, number> = { basse: 0, normale: 1, haute: 2 };

/** Valeur de tri par colonne : le rang de priorité suit l'ordre métier (basse < normale < haute). */
const APPLICATION_SORT_VALUE: Record<string, (row: ApplicationSummary) => SortValue> = {
  offer: (row) => row.jobOffer?.title ?? null,
  company: (row) => row.company.name,
  stage: (row) => row.stage.label,
  status: (row) => applicationStatusLabel(row),
  priority: (row) => PRIORITY_RANK[row.priority] ?? null,
  sent: (row) => row.sentOn,
};

function ApplicationTable({
  rows,
  noneAtAll,
  onCreate,
  resetKey,
  selectedIds,
  onToggle,
  onToggleAll,
}: {
  rows: ApplicationSummary[];
  noneAtAll: boolean;
  onCreate: () => void;
  resetKey: string;
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
  onToggleAll: (ids: string[], on: boolean) => void;
}) {
  // Plus récentes d'abord : tri par date d'envoi décroissant par défaut.
  const [sort, setSort] = useState<SortState | null>({ key: 'sent', direction: 'descending' });
  const sortedRows = sortRows(rows, sort, (row, key) => APPLICATION_SORT_VALUE[key](row));
  // Pagination après tri : la page affichée suit l'ordre de l'ensemble, pas seulement de la page courante.
  const { page, pageCount, pageItems, setPage } = usePagination(sortedRows, APPLICATION_PAGE_SIZE, [sort, resetKey]);
  if (rows.length === 0) {
    return <EmptyApplications noneAtAll={noneAtAll} onCreate={onCreate} />;
  }
  const header = (label: string, key: string) => <SortableHeaderCell label={label} sortKey={key} sort={sort} onSort={(k) => setSort(nextSort(sort, k))} />;
  return (
    <>
    <Table>
      <caption className="sr-only">Liste des candidatures</caption>
      <TableHeader>
        <TableRow>
          <TableHeaderCell scope="col">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              aria-label="Sélectionner toutes les candidatures affichées"
              checked={rows.length > 0 && rows.every((row) => selectedIds.has(row.id))}
              onChange={(event) => onToggleAll(rows.map((row) => row.id), event.target.checked)}
            />
          </TableHeaderCell>
          {header('Offre liée', 'offer')}
          {header('Entreprise', 'company')}
          {header('Étape', 'stage')}
          {header('Statut', 'status')}
          {header('Priorité', 'priority')}
          {header('Envoi', 'sent')}
          <TableHeaderCell scope="col">
            <span className="sr-only">Actions</span>
          </TableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        {pageItems.map((row) => (
          <TableRow key={row.id}>
            <TableCell>
              <input type="checkbox" className="size-4 accent-primary" aria-label={`Sélectionner ${row.title}`} checked={selectedIds.has(row.id)} onChange={() => onToggle(row.id)} />
            </TableCell>
            <TableCell>
              {row.jobOffer ? (
                <Link to={`/offres?id=${row.jobOffer.id}`} className="font-medium underline-offset-4 hover:underline">
                  {row.jobOffer.title}
                </Link>
              ) : (
                <Badge variant="neutral" label="Sans offre" />
              )}
            </TableCell>
            <TableCell><CompanyName company={row.company} link /></TableCell>
            <TableCell><Badge variant={stageTag(row.stage.category)} label={row.stage.label} /></TableCell>
            <TableCell>
              <span className="flex flex-wrap gap-1.5">
                <Badge variant={statusTag(row.closed, row.archived)} label={applicationStatusLabel(row)} />
                {row.needsFollowUp && <Badge variant="warning" label="À relancer" />}
              </span>
            </TableCell>
            <TableCell><Badge variant={priorityTag(row.priority)} label={label(row.priority)} /></TableCell>
            <TableCell><span className="tabular-nums">{row.sentOn ? formatDate(row.sentOn) : (row.sentDateMissing ? 'Date manquante' : 'Non envoyée')}</span></TableCell>
            <TableCell>
              <Link to={`/candidatures/${row.id}`} className={buttonClassName({ variant: 'secondary', size: 'sm' })} aria-label={`Modifier ${row.title}`}>
                Modifier
              </Link>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    <PaginationNav page={page} pageCount={pageCount} onPageChange={setPage} />
    </>
  );
}

function ApplicationCards({ rows, noneAtAll, onCreate, resetKey }: { rows: ApplicationSummary[]; noneAtAll: boolean; onCreate: () => void; resetKey: string }) {
  const [selected, setSelected] = useState<ApplicationSummary | null>(null);
  const { page, pageCount, pageItems, setPage } = usePagination(rows, APPLICATION_PAGE_SIZE, resetKey);
  if (rows.length === 0) {
    return <EmptyApplications noneAtAll={noneAtAll} onCreate={onCreate} />;
  }
  return (
    <>
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Candidatures">
      {pageItems.map((row) => (
        <li key={row.id}>
          <article className="h-full">
            <Card className="h-full">
              <div className="grid h-full content-start gap-3">
                <div className="flex items-start justify-between gap-2">
                  <Heading level={2}>
                    <Link to={`/candidatures/${row.id}`} className="underline-offset-4 hover:underline">
                      {row.title}
                    </Link>
                  </Heading>
                  {row.needsFollowUp && <Badge variant="warning" label="À relancer" />}
                </div>
                <Text tone="secondary"><CompanyName company={row.company} /></Text>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant={stageTag(row.stage.category)} label={row.stage.label} />
                  <Badge variant={originTag(row.origin)} label={label(row.origin)} />
                  {row.priority === 'haute' && <Badge variant="red" label="Priorité haute" />}
                  {row.archived && <Badge variant="neutral" label="Archivée" />}
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
                  <span className="tabular-nums">{row.sentOn ? `Envoyée le ${formatDate(row.sentOn)}` : row.sentDateMissing ? 'Date d’envoi manquante' : 'Non envoyée'}</span>
                  <Button variant="ghost" isIconOnly icon={<Eye aria-hidden="true" />} onClick={() => setSelected(row)} aria-haspopup="dialog" label={`Voir ${row.title}`} />
                </div>
              </div>
            </Card>
          </article>
        </li>
      ))}
    </ul>
    <PaginationNav page={page} pageCount={pageCount} onPageChange={setPage} />
    <SidePanel
      open={selected !== null}
      onClose={() => setSelected(null)}
      title={selected?.title ?? ''}
      description={selected ? `${selected.company.name} · ${selected.stage.label}` : undefined}
      footer={
        selected ? (
          <Link to={`/candidatures/${selected.id}`} className={buttonClassName({ variant: 'primary' })}>
            Ouvrir la fiche complète
          </Link>
        ) : undefined
      }
    >
      {selected && (
        <PropertyList
          items={[
            { label: 'Entreprise', value: selected.company.name },
            { label: 'Client final', value: selected.endClientCompany?.name ?? EMPTY_VALUE },
            { label: 'Étape', value: selected.stage.label },
            { label: 'Statut', value: applicationStatusLabel(selected) },
            { label: 'Origine', value: label(selected.origin) },
            { label: 'Canal', value: selected.channel },
            { label: 'Mode de recrutement', value: label(selected.recruitmentMode) },
            { label: 'Priorité', value: label(selected.priority) },
            { label: 'Date d’envoi', value: selected.sentOn ? formatDate(selected.sentOn) : (selected.sentDateMissing ? 'Manquante' : 'Non envoyée') },
            { label: 'Relance', value: selected.needsFollowUp ? 'À relancer' : 'Aucune relance due' },
          ]}
        />
      )}
    </SidePanel>
    </>
  );
}

interface SavedFilter {
  id: string;
  name: string;
  query: string;
}

/**
 * Sérialise les critères au format accepté par l'API des filtres enregistrés (lettres, chiffres, = & . % -).
 * encodeURIComponent laisse passer ' ( ) * ! ~ : on les encode aussi.
 */
export function encodeFilters(search: string, filters: ApplicationFilters, archived: boolean): string {
  const pairs: [string, string][] = [
    ['q', search.trim()],
    ['stage', filters.stage],
    ['status', filters.status],
    ['priority', filters.priority],
    ['origin', filters.origin],
    ['relance', filters.followUpOnly ? '1' : ''],
    ['archived', archived ? '1' : ''],
  ];
  return pairs
    .filter(([, value]) => value !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(value).replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`)
    .join('&');
}

/** Filtres enregistrés par l'utilisateur (BR : isolés par compte). Suppression confirmée en deux temps. */
function SavedFiltersBar({ query, onApply, onAnnounce }: { query: string; onApply: (query: string) => void; onAnnounce: (message: string) => void }) {
  const [saved, setSaved] = useState<SavedFilter[]>([]);
  const [chosen, setChosen] = useState('');
  const [name, setName] = useState('');
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiRequest<SavedFilter[]>('/api/saved-filters?scope=applications')
      .then(setSaved)
      .catch(() => setError('Filtres enregistrés indisponibles.'));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed === '') return;
    setBusy(true);
    setError(null);
    try {
      const created = await apiRequest<SavedFilter>('/api/saved-filters', { method: 'POST', body: { name: trimmed, scope: 'applications', query } });
      setSaved((current) => [...current, created]);
      setChosen(created.id);
      setName('');
      onAnnounce(`Filtre « ${trimmed} » enregistré.`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(filter: SavedFilter) {
    if (pendingDelete !== filter.id) {
      setPendingDelete(filter.id);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/saved-filters/${filter.id}`, { method: 'DELETE' });
      setSaved((current) => current.filter((item) => item.id !== filter.id));
      setChosen('');
      setPendingDelete(null);
      onAnnounce(`Filtre « ${filter.name} » supprimé.`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Suppression impossible.');
    } finally {
      setBusy(false);
    }
  }

  const current = saved.find((filter) => filter.id === chosen);

  return (
    <div className="grid gap-2 border-t border-border pt-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-56">
          <Selector
            label="Filtres enregistrés"
            options={[{ value: '', label: saved.length > 0 ? 'Choisir un filtre' : 'Aucun filtre enregistré' }, ...saved.map((filter) => ({ value: filter.id, label: filter.name }))]}
            value={chosen}
            onChange={(value) => {
              const id = value ?? '';
              setChosen(id);
              setPendingDelete(null);
              const picked = saved.find((filter) => filter.id === id);
              if (picked) onApply(picked.query);
            }}
          />
        </div>
        {current && (
          <Button
            variant="secondary"
            size="sm"
            isDisabled={busy}
            onClick={() => void remove(current)}
            label={pendingDelete === current.id ? `Confirmer la suppression de « ${current.name} »` : `Supprimer « ${current.name} »`}
          />
        )}
        <form onSubmit={(event) => void save(event)} className="flex flex-wrap items-end gap-2">
          <div className="w-56">
            <TextInput label="Nom du filtre actuel" value={name} onChange={setName} placeholder="Ex. Haute priorité à relancer" />
          </div>
          <Button type="submit" variant="secondary" size="sm" isDisabled={busy || name.trim() === '' || query === ''} label="Enregistrer ce filtre" />
        </form>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-2">
      <span className="sr-only">Chargement…</span>
      {[0, 1, 2, 3, 4].map((index) => (
        <div key={index} aria-hidden="true" className="h-12 animate-pulse rounded-md bg-gray-100 dark:bg-white/5" />
      ))}
    </div>
  );
}

/** Aucune candidature du tout : guider vers la création. Sinon, simple absence de résultat pour la recherche. */
function EmptyApplications({ noneAtAll, onCreate }: { noneAtAll: boolean; onCreate: () => void }) {
  if (noneAtAll) {
    return (
      <div className="grid justify-items-start gap-3 rounded-lg border border-dashed border-border p-6">
        <Text tone="secondary">Aucune candidature pour le moment. Ajoutez la première pour suivre vos envois.</Text>
        <Button variant="primary" size="sm" icon={<Plus aria-hidden="true" />} onClick={onCreate} label="Nouvelle candidature" />
      </div>
    );
  }
  return <Text tone="secondary">Aucune candidature ne correspond à ces critères.</Text>;
}
