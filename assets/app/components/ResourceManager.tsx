import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from 'react';
import { RichTextEditor } from '@/components/admin/rich-text-editor';
import { ApiError, apiRequest } from '../api';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { TextInput } from '@astryxdesign/core/TextInput';
import { DateInput } from '@astryxdesign/core/DateInput';
import type { ComponentProps } from 'react';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Field } from './Field';
import { PageHeader } from '@/components/admin/page-header';
import { ViewSwitch, usePersistedView } from '@/components/admin/view-switch';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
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

interface ResourceManagerProps<T extends { id: string }> {
  title: string;
  endpoint: string;
  itemLabel: string;
  fields: FieldDef<T>[];
  columns: ColumnDef<T>[];
  emptyText: string;
  /** Si fourni, la liste peut s'afficher en cartes (bascule Cartes / Tableau). */
  card?: CardDef<T>;
  icon?: LucideIcon;
  lead?: string;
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
export function ResourceManager<T extends { id: string }>({ title, endpoint, itemLabel, fields, columns, emptyText, card, icon, lead }: ResourceManagerProps<T>) {
  const [view, setView] = usePersistedView<'cards' | 'table'>(`postulo.view.${endpoint}`, 'cards', ['cards', 'table']);
  const [detailItem, setDetailItem] = useState<T | null>(null);
  const showCards = Boolean(card) && view === 'cards';
  const [items, setItems] = useState<T[]>([]);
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

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const query = search.trim() ? `&q=${encodeURIComponent(search.trim())}` : '';
      const page = await apiRequest<{ items: T[] }>(`${endpoint}?perPage=100${query}`);
      setItems(page.items);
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
        await apiRequest(endpoint, { method: 'POST', body });
        setAnnouncement(`${itemLabel} créé.`);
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
        <Button variant="outline" size="icon" title="Modifier" onClick={() => startEdit(item)} aria-label={`Modifier ${name}`}>
          <Pencil aria-hidden="true" />
        </Button>
        {confirmDeleteId === item.id ? (
          <span className="flex flex-wrap items-center gap-2 text-sm">
            <span>Confirmer la suppression ?</span>
            <Button variant="destructive" size="sm" onClick={() => void handleDelete(item.id)}>
              Supprimer définitivement
            </Button>
            <Button variant="outline" size="sm" onClick={() => setConfirmDeleteId(null)}>
              Annuler
            </Button>
          </span>
        ) : (
          <Button variant="ghost" size="icon" title="Supprimer" onClick={() => setConfirmDeleteId(item.id)} aria-label={`Supprimer ${name}`}>
            <Trash2 aria-hidden="true" />
          </Button>
        )}
      </div>
    );
  }

  return (
    <section aria-labelledby="titre-ressource" className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader id="titre-ressource" title={title} icon={icon} lead={lead} />
        <div className="flex flex-wrap items-end gap-3">
          {card && (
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
          <Button onClick={() => startEdit('new')}>
            <Plus aria-hidden="true" />
            Nouveau
          </Button>
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {loadError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {loadError}
        </p>
      )}

      {editing !== null && (
        <Card>
          <div id="titre-formulaire">
            <Heading level={2}>{editing === 'new' ? `Nouveau ${itemLabel.toLowerCase()}` : `Modifier : ${itemLabel.toLowerCase()}`}</Heading>
          </div>
          <div>
            <form className="grid max-w-xl gap-4" onSubmit={handleSubmit} noValidate aria-labelledby="titre-formulaire">
              {formError && (
                <p role="alert" className="text-sm font-medium text-destructive">
                  {formError}
                </p>
              )}
              {fields.map((field) => {
                const fieldLabel = field.required ? `${field.label} (obligatoire)` : field.label;
                const error = errors[field.name];
                const status = error ? { type: 'error' as const, message: error } : undefined;
                const value = values[field.name] ?? '';
                const update = (next: string) => setValues((current) => ({ ...current, [field.name]: next }));
                if (field.type === 'richtext' || field.relation || field.choices) {
                  return (
                    <Field key={field.name} label={fieldLabel} error={error} hint={field.hint}>
                      {({ id, describedBy, invalid }) => {
                        const common = {
                          id,
                          'aria-describedby': describedBy,
                          'aria-invalid': invalid,
                          value,
                          onChange: (event: { target: { value: string } }) => update(event.target.value),
                        };
                        if (field.relation) {
                          return (
                            <Select {...common}>
                              <option value="">{field.relation.placeholder}</option>
                              {(relationOptions[field.name] ?? []).map((option) => (
                                <option key={option.id} value={option.id}>
                                  {option.name ?? option.displayName ?? option.title}
                                </option>
                              ))}
                            </Select>
                          );
                        }
                        if (field.choices) {
                          return (
                            <Select {...common}>
                              <option value="">—</option>
                              {field.choices.map((choice) => (
                                <option key={choice} value={choice}>
                                  {label(choice)}
                                </option>
                              ))}
                            </Select>
                          );
                        }
                        return <RichTextEditor id={id} label={field.label} value={value} describedBy={describedBy} invalid={invalid} onChange={update} />;
                      }}
                    </Field>
                  );
                }
                if (field.type === 'textarea') {
                  return <TextArea key={field.name} label={fieldLabel} description={field.hint} status={status} rows={3} value={value} onChange={update} />;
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
                    status={status}
                    type={field.type === 'email' || field.type === 'url' ? field.type : 'text'}
                    value={value}
                    onChange={update}
                  />
                );
              })}
              <div className="flex gap-2">
                <Button type="submit" disabled={saving}>
                  {saving ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Annuler
                </Button>
              </div>
            </form>
          </div>
        </Card>
      )}

      {status === 'loading' && <p aria-busy="true" className="text-sm text-muted-foreground">Chargement…</p>}
      {status === 'ready' && items.length === 0 && <p className="text-sm text-muted-foreground">{emptyText}</p>}
      {status === 'ready' && items.length > 0 && showCards && card && (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label={title}>
          {items.map((item) => (
            <li key={item.id}>
              <article className="grid h-full content-start gap-3 rounded-lg border border-border bg-card p-5">
                {card.media && card.media(item)}
                <h2 className="text-lg">{card.title(item)}</h2>
                <div className="text-sm text-muted-foreground">{card.meta(item)}</div>
                {card.body && <div className="text-sm">{card.body(item)}</div>}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <Button variant="outline" size="icon" title="Voir" onClick={() => setDetailItem(item)} aria-haspopup="dialog" aria-label={`Voir ${card.title(item)}`}>
                    <Eye aria-hidden="true" />
                  </Button>
                  {renderActions(item)}
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
      {status === 'ready' && items.length > 0 && !showCards && (
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column.label} scope="col">
                  {column.label}
                </TableHead>
              ))}
              <TableHead scope="col">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                {columns.map((column) => (
                  <TableCell key={column.label}>{column.cell ? column.cell(item) : column.render(item)}</TableCell>
                ))}
                <TableCell className="whitespace-nowrap text-right">{renderActions(item)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {card && (
        <Dialog open={detailItem !== null} onOpenChange={(open) => !open && setDetailItem(null)}>
          {detailItem && (
            <DialogContent className="left-auto right-0 top-0 h-dvh max-h-dvh w-full max-w-2xl translate-x-0 translate-y-0 content-start gap-5 overflow-y-auto rounded-none border-y-0 border-r-0 p-6">
              {card.sheet ? (
                <>
                  <DialogTitle className="sr-only">{card.title(detailItem)}</DialogTitle>
                  <DialogDescription className="sr-only">{card.meta(detailItem)}</DialogDescription>
                  {card.sheet(detailItem, () => void load())}
                </>
              ) : (
                <>
                  {card.media && card.media(detailItem)}
                  <DialogTitle className="font-serif text-2xl">{card.title(detailItem)}</DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground">{card.meta(detailItem)}</DialogDescription>
                  <div className="grid gap-4 text-sm">{(card.details ?? card.body)?.(detailItem)}</div>
                </>
              )}
              <div className="mt-auto flex flex-wrap gap-2 border-t border-border pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    const item = detailItem;
                    setDetailItem(null);
                    startEdit(item);
                  }}
                >
                  <Pencil aria-hidden="true" />
                  <span className="sr-only">Modifier</span>
                </Button>
                <Button variant="outline" onClick={() => setDetailItem(null)}>
                  Fermer
                </Button>
              </div>
            </DialogContent>
          )}
        </Dialog>
      )}
    </section>
  );
}
