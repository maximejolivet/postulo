import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { Field } from './Field';

export interface FieldDef<T> {
  name: string;
  label: string;
  type?: 'text' | 'textarea' | 'email' | 'url' | 'date';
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
}

interface ResourceManagerProps<T extends { id: string }> {
  title: string;
  endpoint: string;
  itemLabel: string;
  fields: FieldDef<T>[];
  columns: ColumnDef<T>[];
  emptyText: string;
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
export function ResourceManager<T extends { id: string }>({ title, endpoint, itemLabel, fields, columns, emptyText }: ResourceManagerProps<T>) {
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

  return (
    <section aria-labelledby="titre-ressource" className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 id="titre-ressource">{title}</h1>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Rechercher">
            {({ id, describedBy }) => (
              <Input id={id} type="search" className="w-56" value={search} aria-describedby={describedBy} onChange={(event) => setSearch(event.target.value)} />
            )}
          </Field>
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
          <CardHeader>
            <CardTitle id="titre-formulaire">{editing === 'new' ? `Nouveau ${itemLabel.toLowerCase()}` : `Modifier : ${itemLabel.toLowerCase()}`}</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="grid max-w-xl gap-4" onSubmit={handleSubmit} noValidate aria-labelledby="titre-formulaire">
              {formError && (
                <p role="alert" className="text-sm font-medium text-destructive">
                  {formError}
                </p>
              )}
              {fields.map((field) => (
                <Field key={field.name} label={field.required ? `${field.label} (obligatoire)` : field.label} error={errors[field.name]} hint={field.hint}>
                  {({ id, describedBy, invalid }) => {
                    const common = {
                      id,
                      'aria-describedby': describedBy,
                      'aria-invalid': invalid,
                      value: values[field.name] ?? '',
                      onChange: (event: { target: { value: string } }) => setValues((current) => ({ ...current, [field.name]: event.target.value })),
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
                              {choice}
                            </option>
                          ))}
                        </Select>
                      );
                    }
                    if (field.type === 'textarea') {
                      return <Textarea {...common} rows={3} />;
                    }
                    return <Input {...common} type={field.type ?? 'text'} required={field.required} />;
                  }}
                </Field>
              ))}
              <div className="flex gap-2">
                <Button type="submit" disabled={saving}>
                  {saving ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Annuler
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {status === 'loading' && <p aria-busy="true" className="text-sm text-muted-foreground">Chargement…</p>}
      {status === 'ready' && items.length === 0 && <p className="text-sm text-muted-foreground">{emptyText}</p>}
      {status === 'ready' && items.length > 0 && (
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
                  <TableCell key={column.label}>{column.render(item)}</TableCell>
                ))}
                <TableCell className="whitespace-nowrap text-right">
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => startEdit(item)} aria-label={`Modifier ${columns[0] ? columns[0].render(item) : itemLabel}`}>
                      Modifier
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
                      <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteId(item.id)} aria-label={`Supprimer ${columns[0] ? columns[0].render(item) : itemLabel}`}>
                        Supprimer
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
