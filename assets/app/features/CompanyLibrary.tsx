import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FileInput, Selector, TextInput } from '@/components/ui/fields';
import { Heading, Text } from '@/components/ui/typography';
import { apiRequest } from '../api';
import { formatDateTime } from '@/lib/dates';

/** Types de document acceptés par le serveur (valeurs de l'enum DocumentType). */
const DOCUMENT_TYPES = [
  { value: 'CV', label: 'CV' },
  { value: 'lettre de motivation', label: 'Lettre de motivation' },
  { value: 'offre', label: 'Offre' },
  { value: 'test', label: 'Test' },
  { value: 'autre', label: 'Autre' },
];

interface LibraryDocument {
  id: string;
  type: string;
  label: string;
  originalName: string;
  sizeBytes: number;
  uploadedAt: string;
}

/** Taille lisible en français : « 830 o », « 412 Ko », « 2,1 Mo ». */
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toLocaleString('fr', { maximumFractionDigits: 1 })} Mo`;
}

/** Médiathèque d'une entreprise : documents déposés, téléchargés et retirés depuis la fiche entreprise. */
export function CompanyLibrary({ companyId }: { companyId: string }) {
  const [documents, setDocuments] = useState<LibraryDocument[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState<string | null>('autre');
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = useCallback(() => {
    setStatus('loading');
    apiRequest<LibraryDocument[]>(`/api/documents?companyId=${encodeURIComponent(companyId)}`)
      .then((items) => {
        setDocuments(items);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, [companyId]);

  useEffect(() => {
    load();
  }, [load]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setError('Choisissez un fichier.');
      return;
    }
    if (!type) {
      setError('Choisissez un type de document.');
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    const body = new FormData();
    body.append('file', file);
    body.append('type', type);
    body.append('companyId', companyId);
    if (label.trim()) body.append('label', label.trim());
    try {
      const token = await fetch('/api/csrf-token', { credentials: 'same-origin' }).then((r) => r.json() as Promise<{ token: string }>);
      const response = await fetch('/api/documents', { method: 'POST', body, credentials: 'same-origin', headers: { 'X-CSRF-TOKEN': token.token } });
      if (!response.ok) {
        const problem = (await response.json().catch(() => ({}))) as { title?: string };
        throw new Error(problem.title ?? 'Téléversement impossible.');
      }
      setFile(null);
      setLabel('');
      setMessage('Document ajouté à la médiathèque.');
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Téléversement impossible.');
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/api/documents/${id}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      setMessage('Document retiré de la médiathèque.');
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Suppression impossible.');
    }
  }

  return (
    <section aria-labelledby="mediatheque-entreprise" className="grid gap-4">
      <div id="mediatheque-entreprise"><Heading level={3}>Médiathèque</Heading></div>

      <form onSubmit={upload} className="grid gap-3" noValidate>
        <FileInput label="Fichier" accept=".pdf,.doc,.docx,.odt,.txt,.png,.jpg,.jpeg" value={file} onChange={setFile} description="PDF, Word, image ou texte. Stocké en privé." />
        <Selector label="Type" options={DOCUMENT_TYPES} value={type} onChange={setType} placeholder="Aucun" />
        <TextInput label="Libellé (facultatif)" value={label} onChange={setLabel} description="Sinon, le nom du fichier est utilisé." />
        <div>
          <Button type="submit" isDisabled={saving} label={saving ? 'Envoi en cours…' : 'Ajouter à la médiathèque'} />
        </div>
      </form>

      <div aria-live="polite" className="grid gap-1">
        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
        {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
      </div>

      {status === 'loading' && <Text tone="secondary">Chargement de la médiathèque…</Text>}
      {status === 'error' && <p role="alert" className="text-sm font-medium text-destructive">Médiathèque indisponible. Rechargez la page.</p>}
      {status === 'ready' && documents.length === 0 && <Text tone="secondary">Aucun document pour cette entreprise.</Text>}
      {status === 'ready' && documents.length > 0 && (
        <ul className="grid divide-y divide-border">
          {documents.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <div className="grid gap-0.5">
                <span className="font-medium">{item.label}</span>
                <span className="text-xs text-muted-foreground">
                  {item.type} · {formatSize(item.sizeBytes)} · {formatDateTime(item.uploadedAt)}
                </span>
              </div>
              <div className="flex gap-2">
                <a href={`/api/documents/${item.id}/download`} download className="inline-flex h-8 items-center rounded-md px-2 font-medium text-foreground underline-offset-4 hover:underline">
                  Télécharger <span className="sr-only">{item.originalName}</span>
                </a>
                {confirmDeleteId === item.id ? (
                  <>
                    <Button variant="destructive" size="sm" onClick={() => void remove(item.id)} label="Confirmer" />
                    <Button variant="secondary" size="sm" onClick={() => setConfirmDeleteId(null)} label="Annuler" />
                  </>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteId(item.id)} label="Retirer" aria-label={`Retirer ${item.label}`} />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
