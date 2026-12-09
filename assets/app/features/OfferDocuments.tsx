import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiRequest } from '../api';
import type { DocumentItem, JobOffer } from '../types';
import { Button } from '@/components/ui/button';
import { FileInput } from '@/components/ui/fields';
import { Heading, Text } from '@/components/ui/typography';
import { formatSize } from './DocumentsPage';

const ACCEPTED = '.pdf,.docx,.png,.jpg,.jpeg';

/**
 * Documents rattachés à une offre (champ « Documents » du détail) : liste, téléchargement et ajout.
 * Le téléversement rattache le fichier à l'offre (type « offre »), même protocole que la bibliothèque.
 */
export function OfferDocuments({ offer }: { offer: JobOffer }) {
  const [documents, setDocuments] = useState<DocumentItem[] | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    apiRequest<DocumentItem[]>(`/api/documents?jobOfferId=${offer.id}`)
      .then(setDocuments)
      .catch(() => setError('Chargement des documents impossible.'));
  }, [offer.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setError('Choisissez un fichier.');
      return;
    }
    setSaving(true);
    setError(null);
    const body = new FormData();
    body.append('file', file);
    body.append('type', 'offre');
    body.append('jobOfferId', offer.id);
    try {
      const token = await fetch('/api/csrf-token', { credentials: 'same-origin' }).then((r) => r.json() as Promise<{ token: string }>);
      const response = await fetch('/api/documents', { method: 'POST', body, credentials: 'same-origin', headers: { 'X-CSRF-TOKEN': token.token } });
      if (!response.ok) {
        const problem = (await response.json().catch(() => ({}))) as { title?: string };
        throw new Error(problem.title ?? 'Téléversement impossible.');
      }
      setFile(null);
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Téléversement impossible.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="documents-offre" className="grid gap-3">
      <div id="documents-offre"><Heading level={3}>Documents</Heading></div>
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {documents === null ? (
        <Text tone="secondary">Chargement…</Text>
      ) : documents.length === 0 ? (
        <Text tone="secondary">Aucun document rattaché à cette offre.</Text>
      ) : (
        <ul className="divide-y divide-border border-y border-border" aria-label="Documents de l’offre">
          {documents.map((doc) => (
            <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <strong>{doc.label}</strong> <span className="text-muted-foreground">{doc.type} · {formatSize(doc.sizeBytes)}</span>
              </span>
              <Button variant="ghost" isIconOnly icon={<Download aria-hidden="true" />} href={`/api/documents/${doc.id}/download`} label={`Télécharger ${doc.label}`} />
            </li>
          ))}
        </ul>
      )}
      <form className="grid gap-3" onSubmit={upload} noValidate aria-label="Ajouter un document à l’offre">
        <FileInput
          label="Ajouter un document (PDF, DOCX, PNG ou JPEG, 10 Mo maximum)"
          accept={ACCEPTED}
          value={file}
          onChange={(next) => setFile(Array.isArray(next) ? (next[0] ?? null) : next)}
        />
        <div>
          <Button type="submit" variant="secondary" isDisabled={saving || !file} label={saving ? 'Envoi…' : 'Ajouter le document'} />
        </div>
      </form>
    </section>
  );
}
