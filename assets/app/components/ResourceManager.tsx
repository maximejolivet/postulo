import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { RichTextEditor } from '@/components/admin/rich-text-editor';
import { ApiError, apiRequest } from '../api';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/surfaces';
import { Heading } from '@/components/ui/typography';
import { Text } from '@/components/ui/typography';
import { TextInput } from '@/components/ui/fields';
import { DateInput } from '@/components/ui/fields';
import type { ComponentProps } from 'react';
import { Selector } from '@/components/ui/fields';
import { useSearchParams } from 'react-router-dom';
import { nextSort, SortableHeaderCell, sortRows, type SortState, type SortValue, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@/components/ui/table';
import { PaginationNav, usePagination } from '@/components/ui/pagination';
import { TextArea } from '@/components/ui/fields';
import { PageHeader } from '@/components/admin/page-header';
import { ViewSwitch, usePersistedView } from '@/components/admin/view-switch';
import { Drawer } from '@/components/ui/overlays';
import { SidePanel } from '@/components/admin/side-panel';
import type { LucideIcon } from 'lucide-react';
import { label } from '../referential';

export interface FieldDef<T> {
  name: string;
  label: string;
  type?: 'text' | 'textarea' | 'email' | 'url' | 'date' | 'richtext';
  required?: boolean;
  /** Valeur initiale à partir d'un élément existant (par défaut : item[name]). */
  read?: (item: T) => string;
  /** Liste de choix fermée. */
  choices?: readonly string[];
  /** Relation vers une autre ressource : liste déroulante alimentée par son endpoint. */
  relation?: { endpoint: string; placeholder: string };
  hint?: string;
}

export interface ColumnDef<T> {
  label: string;
  render: (item: T) => string;
  /** Valeur de tri ; sans elle, la colonne n'est pas triable. */
  sortValue?: (item: T) => SortValue;
  /** Rendu riche de la cellule (lien, badge) ; à défaut, render. */
  cell?: (item: T) => ReactNode;
}

/** Présentation en cartes (à la place du tableau) : titre, méta-données et détail facultatif. */
export interface CardDef<T> {
  title: (item: T) => string;
  meta: (item: T) => ReactNode;
  body?: (item: T) => ReactNode;
  /** Visuel en tête de carte (logo carré, vignette) ; affiché aussi dans le panneau « Voir ». */
  media?: (item: T) => ReactNode;
  /** Contenu complet du panneau « Voir » (à défaut : le détail de la carte). */
  details?: (item: T) => ReactNode;
  /** Page complète du panneau « Voir » : remplace l'en-tête et le détail par défaut (titre et méta restent accessibles). */
  sheet?: (item: T, refresh: () => void) => ReactNode;
}

export interface ResourceFilter<T> {
  key: string;
  label: string;
  /** Choix proposés ; reçoit les éléments chargés (ex. liste des entreprises présentes). */
  options: (items: T[]) => { value: string; label: string }[];
  match: (item: T, value: string) => boolean;
}

interface ResourceManagerProps<T extends {
  id: string }> {
  /** Lignes par page (défaut 50). */
  pageSize?: number;
  /** Tri initial du tableau (colonne par libellé). */
  defaultSort?: SortState;
  title: string;
  /** Filtres à liste déroulante, appliqués côté client à la liste chargée. */
  filters?: ResourceFilter<T>[];
  endpoint: string;
  itemLabel: string;
  fields: FieldDef<T>[];
  columns: ColumnDef<T>[];
  emptyText: string;
  /** Si fourni, la liste peut s'afficher en cartes (bascule Cartes / Tableau). */
  card?: CardDef<T>;
  /** Sans bascule : la liste reste en tableau, et la fiche de détail s'ouvre par un bouton « Voir ». */
  tableOnly?: boolean;
  icon?: LucideIcon;
  lead?: string;
  /** Contenu inséré au-dessus de la liste ; reçoit de quoi recharger la liste après une action. */
  beforeList?: (reload: () => void) => ReactNode;
}

interface RelationOption {
  id: string;
  name?: string;
  displayName?: string;
  title?: string;
}

type FormValues = Record<string, string>;
type FormErrors = Record<string, string>;

/**
 * Liste, création, modification et suppression confirmée d'une ressource simple (UC-02 à UC-04).
 * Erreurs de validation de l'API rattachées à chaque champ.
 */
export function ResourceManager<T extends { id: string }>({ title, endpoint, itemLabel, fields, columns, emptyText, card, tableOnly = false, icon, lead, filters = [], defaultSort, pageSize = 50, beforeList }: ResourceManagerProps<T>) {
  const [view, setView] = usePersistedView<'cards' | 'table'>(`postulo.view.${endpoint}`, 'table', ['cards', 'table']);
  const [detailItem, setDetailItem] = useState<T | null>(null);
  // Lien profond : ?id=… ouvre la fiche ; la fermer retire le paramètre.
  const [searchParams, setSearchParams] = useSearchParams();
  const closeDetail = useCallback(() => {
    setDetailItem(null);
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);
  const requestedId = searchParams.get('id');
  const showCards = Boolean(card) && !tableOnly && view === 'cards';
  const [loadedItems, setItems] = useState<T[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<T | 'new' | null>(null);
  const [values, setValues] = useState<FormValues>({});
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [relationOptions, setRelationOptions] = useState<Record<string, RelationOption[]>>({});
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  // Liste affichée : éléments chargés, moins ceux qui ne respectent pas un filtre renseigné.
  const items = loadedItems.filter((item) => filters.every((filter) => !filterValues[filter.key] || filter.match(item, filterValues[filter.key])));
  // Tri du tableau (cartes non concernées) : clic sur un en-tête de colonne qui a une valeur de tri.
  const [sort, setSort] = useState<SortState | null>(defaultSort ?? null);
  const shownItems = sortRows(items, sort, (item, key) => columns.find((column) => column.label === key)?.sortValue?.(item) ?? null);
  const { page: currentPage, pageCount, pageItems: pagedItems, setPage } = usePagination(shownItems, pageSize, [search, filterValues, sort]);
  const countLabel = `${shownItems.length === items.length ? items.length : `${shownItems.length} sur ${items.length}`} ${itemLabel.toLowerCase()}${(shownItems.length > 1 || items.length > 1) ? 's' : ''}`;
  // Ouverture unique par identifiant demandé : fiche si la ressource en a une, sinon formulaire de modification (ex. offres).
  const openedRequest = useRef<string | null>(null);
  useEffect(() => {
    if (!requestedId || status !== 'ready' || openedRequest.current === requestedId) {
      return;
    }
    const item = loadedItems.find((candidate) => candidate.id === requestedId);
    if (!item) {
      return;
    }
    openedRequest.current = requestedId;
    if (card?.sheet) {
      setDetailItem(item);
    } else {
      startEdit(item);
    }
  }, [requestedId, loadedItems, status, card]);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const query = search.trim() ? `&q=${encodeURIComponent(search.trim())}` : '';
      // Le serveur plafonne chaque page à 100 : on charge toutes les pages pour que tri, filtres et pagination portent sur l'ensemble.
      const all: T[] = [];
      let nextPage = 1;
      let total = Number.POSITIVE_INFINITY;
      while (all.length < total) {
        const response = await apiRequest<{ items: T[]; total: number }>(`${endpoint}?perPage=100&page=${nextPage}${query}`);
        all.push(...response.items);
        total = response.total;
        nextPage += 1;
        if (response.items.length === 0) break;
      }
      setItems(all);
      setStatus('ready');
      setLoadError(null);
    } catch (caught) {
      setStatus('error');
      setLoadError(caught instanceof ApiError ? caught.message : 'Chargement impossible.');
    }
  }, [endpoint, search]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    for (const field of fields) {
      if (field.relation && !relationOptions[field.name]) {
        apiRequest<{ items: RelationOption[] }>(`${field.relation.endpoint}?perPage=100`)
          .then((page) => setRelationOptions((current) => ({ ...current, [field.name]: page.items })))
          .catch(() => setRelationOptions((current) => ({ ...current, [field.name]: [] })));
      }
    }
    // Les relations ne se chargent qu'une fois par écran.
  }, []);

  function startEdit(target: T | 'new') {
    const initial: FormValues = {};
    for (const field of fields) {
      initial[field.name] = target === 'new' ? '' : field.read ? field.read(target) : String((target as Record<string, unknown>)[field.name] ?? '');
    }
    setValues(initial);
    setErrors({});
    setFormError(null);
    setEditing(target);
  }

  function buildPayload(): Record<string, string | null> {
    const payload: Record<string, string | null> = {};
    for (const field of fields) {
      const value = (values[field.name] ?? '').trim();
      payload[field.name] = value === '' ? null : value;
    }
    return payload;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const localErrors: FormErrors = {};
    for (const field of fields) {
      if (field.required && !(values[field.name] ?? '').trim()) {
        localErrors[field.name] = `Le champ « ${field.label} » est obligatoire.`;
      }
    }
    setErrors(localErrors);
    if (Object.keys(localErrors).length > 0) {
      setFormError('Corrigez les champs signalés.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const body = buildPayload();
      if (editing === 'new') {
        const saved = await apiRequest<{ possibleDuplicateIds?: string[] }>(endpoint, { method: 'POST', body });
        const duplicates = saved.possibleDuplicateIds?.length ?? 0;
        // Doublon probable : signalé sans bloquer l'enregistrement (BR-11).
        setAnnouncement(duplicates > 0 ? `${itemLabel} créé. Attention : ${duplicates} doublon${duplicates > 1 ? 's' : ''} probable${duplicates > 1 ? 's' : ''} déjà enregistré${duplicates > 1 ? 's' : ''}.` : `${itemLabel} créé.`);
      } else if (editing) {
        await apiRequest(`${endpoint}/${editing.id}`, { method: 'PATCH', body });
        setAnnouncement(`${itemLabel} modifié.`);
      }
      setEditing(null);
      await load();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setErrors(caught.errors);
        setFormError(caught.message);
      } else {
        setFormError('Enregistrement impossible. Réessayez.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await apiRequest(`${endpoint}/${id}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      setAnnouncement(`${itemLabel} supprimé.`);
      await load();
    } catch (caught) {
      setConfirmDeleteId(null);
      setLoadError(caught instanceof ApiError ? caught.message : 'Suppression impossible.');
    }
  }

  function renderActions(item: T) {
    const name = columns[0] ? columns[0].render(item) : itemLabel;
    return (
      <div className="flex flex-wrap justify-end gap-2">
        {tableOnly && card && <Button variant="ghost" isIconOnly icon={<Eye aria-hidden="true" />} onClick={() => setDetailItem(item)} aria-haspopup="dialog" label={`Voir ${name}`} />}
        <Button variant="secondary" isIconOnly icon={<Pencil aria-hidden="true" />} onClick={() => startEdit(item)} label={`Modifier ${name}`} />
        {confirmDeleteId === item.id ? (
          <span className="flex flex-wrap items-center gap-2 text-sm">
            <span>Confirmer la suppression ?</span>
            <Button variant="destructive" size="sm" onClick={() => void handleDelete(item.id)} label="Supprimer définitivement" />
            <Button variant="secondary" size="sm" onClick={() => setConfirmDeleteId(null)} label="Annuler" />
          </span>
        ) : (
          <Button variant="ghost" isIconOnly icon={<Trash2 aria-hidden="true" />} onClick={() => setConfirmDeleteId(item.id)} label={`Supprimer ${name}`} />
        )}
      </div>
    );
  }

  return (
    <section aria-labelledby="titre-ressource" className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader id="titre-ressource" title={title} icon={icon} lead={lead} />
        <div className="flex flex-wrap items-end gap-3">
          {filters.map((filter) => (
            <div key={filter.key} className="w-44">
              <Selector
                label={filter.label}
                options={[{ value: '', label: 'Tous' }, ...filter.options(loadedItems)]}
                value={filterValues[filter.key] ?? ''}
                onChange={(value) => setFilterValues({ ...filterValues, [filter.key]: value ?? '' })}
              />
            </div>
          ))}
          {card && !tableOnly && (
            <ViewSwitch
              label="Affichage"
              value={view}
              onChange={setView}
              options={[
                { value: 'cards', label: 'Cartes' },
                { value: 'table', label: 'Tableau' },
              ]}
            />
          )}
          <div className="w-56">
            <TextInput label="Rechercher" type="search" value={search} onChange={setSearch} />
          </div>
          <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => startEdit('new')} label="Nouveau" />
        </div>
      </div>

      {beforeList?.(() => void load())}

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {loadError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {loadError}
        </p>
      )}

      <SidePanel
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? `Nouveau ${itemLabel.toLowerCase()}` : `Modifier : ${itemLabel.toLowerCase()}`}
      >
        {editing !== null && (
          <div>
            <form className="grid gap-4" onSubmit={handleSubmit} noValidate aria-label={editing === 'new' ? `Nouveau ${itemLabel.toLowerCase()}` : `Modifier : ${itemLabel.toLowerCase()}`}>
              {formError && (
                <p role="alert" className="text-sm font-medium text-destructive">
                  {formError}
                </p>
              )}
              {fields.map((field) => {
                const fieldLabel = field.required ? `${field.label} (obligatoire)` : field.label;
                const error = errors[field.name];
                const value = values[field.name] ?? '';
                const update = (next: string) => setValues((current) => ({ ...current, [field.name]: next }));
                if (field.relation) {
                  return (
                    <Selector
                      key={field.name}
                      label={fieldLabel}
                      description={field.hint}
                      error={error}
                      options={(relationOptions[field.name] ?? []).map((option) => ({ value: option.id, label: option.name ?? option.displayName ?? option.title ?? option.id }))}
                      placeholder={field.relation.placeholder}
                      value={value || null}
                      onChange={(next) => update(next ?? '')}
                    />
                  );
                }
                if (field.choices) {
                  return (
                    <Selector
                      key={field.name}
                      label={fieldLabel}
                      description={field.hint}
                      error={error}
                      options={field.choices.map((choice) => ({ value: choice, label: label(choice) }))}
                      placeholder="—"
                      value={value || null}
                      onChange={(next) => update(next ?? '')}
                    />
                  );
                }
                if (field.type === 'richtext') {
                  return <RichTextEditor key={field.name} label={fieldLabel} hint={field.hint} error={error} value={value} onChange={update} />;
                }
                if (field.type === 'textarea') {
                  return <TextArea key={field.name} label={fieldLabel} description={field.hint} error={error} rows={3} value={value} onChange={update} />;
                }
                if (field.type === 'date') {
                  return (
                    <DateInput
                      key={field.name}
                      label={fieldLabel}
                      description={field.hint}
                      value={(value || undefined) as ComponentProps<typeof DateInput>['value']}
                      onChange={(next) => update(next ?? '')}
                    />
                  );
                }
                return (
                  <TextInput
                    key={field.name}
                    label={fieldLabel}
                    description={field.hint}
                    error={error}
                    type={field.type === 'email' || field.type === 'url' ? field.type : 'text'}
                    value={value}
                    onChange={update}
                  />
                );
              })}
              <div className="flex gap-2">
                <Button type="submit" variant="primary" isDisabled={saving} label={saving ? 'Enregistrement…' : 'Enregistrer'} />
                <Button type="button" variant="secondary" onClick={() => setEditing(null)} label="Annuler" />
              </div>
            </form>
          </div>
        )}
      </SidePanel>

      {status === 'ready' && items.length > 0 && <p className="text-sm text-muted-foreground">{countLabel}</p>}
      {status === 'loading' && <Text tone="secondary" aria-busy="true">Chargement…</Text>}
      {status === 'ready' && items.length === 0 && <Text tone="secondary">{emptyText}</Text>}
      {status === 'ready' && items.length > 0 && showCards && card && (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={title}>
          {pagedItems.map((item) => (
            <li key={item.id}>
              <article className="h-full">
                <Card className="h-full">
                  <div className="grid h-full content-start gap-3">
                    {card.media && card.media(item)}
                    <Heading level={2}>{card.title(item)}</Heading>
                    <Text tone="secondary" as="div">{card.meta(item)}</Text>
                    {card.body && <div className="text-sm">{card.body(item)}</div>}
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-3 dark:border-gray-800">
                      <Button variant="ghost" isIconOnly icon={<Eye aria-hidden="true" />} onClick={() => setDetailItem(item)} aria-haspopup="dialog" label={`Voir ${card.title(item)}`} />
                      {renderActions(item)}
                    </div>
                  </div>
                </Card>
              </article>
            </li>
          ))}
        </ul>
      )}
      {status === 'ready' && items.length > 0 && !showCards && (
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column) =>
                column.sortValue ? (
                  <SortableHeaderCell key={column.label} label={column.label} sortKey={column.label} sort={sort} onSort={(key) => setSort(nextSort(sort, key))} />
                ) : (
                  <TableHeaderCell key={column.label} scope="col">
                    {column.label}
                  </TableHeaderCell>
                ),
              )}
              <TableHeaderCell scope="col">
                <span className="sr-only">Actions</span>
              </TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pagedItems.map((item) => (
              <TableRow key={item.id}>
                {columns.map((column) => (
                  <TableCell key={column.label}>{column.cell ? column.cell(item) : column.render(item)}</TableCell>
                ))}
                <TableCell>
                  <div className="flex justify-end whitespace-nowrap">{renderActions(item)}</div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {status === 'ready' && <PaginationNav page={currentPage} pageCount={pageCount} onPageChange={setPage} />}
      {card && (
        <Drawer
          isOpen={detailItem !== null}
          onOpenChange={(open) => !open && closeDetail()}
          label={detailItem ? card.title(detailItem) : ''}
        >
          {detailItem && (
            <>
              {card.sheet ? (
                card.sheet(detailItem, () => void load())
              ) : (
                <>
                  {card.media && card.media(detailItem)}
                  <div className="grid gap-1 border-b border-gray-200 pb-4 dark:border-gray-800">
                    <Heading level={2}>{card.title(detailItem)}</Heading>
                    <Text tone="secondary" as="div">{card.meta(detailItem)}</Text>
                  </div>
                  <div className="grid gap-4 py-4 text-sm">{(card.details ?? card.body)?.(detailItem)}</div>
                </>
              )}
              <div className="mt-auto flex flex-wrap gap-2 border-t border-gray-200 pt-4 dark:border-gray-800">
                <Button
                  variant="secondary"
                  isIconOnly
                  icon={<Pencil aria-hidden="true" />}
                  label="Modifier"
                  onClick={() => {
                    const item = detailItem;
                    closeDetail();
                    startEdit(item);
                  }}
                />
                <Button variant="secondary" onClick={() => closeDetail()} label="Fermer" />
              </div>
            </>
          )}
        </Drawer>
      )}
    </section>
  );
}
