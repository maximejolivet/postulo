import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { Field } from '../components/Field';
import type { ApplicationSummary, JobOffer, Page } from '../types';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const DOCUMENT_TYPES = ['CV', 'lettre de motivation', 'offre', 'test', 'autre'] as const;
const ACCEPTED = '.pdf,.docx,.png,.jpg,.jpeg';

interface DocumentItem {
  id: string;
  type: string;
  label: string;
  originalName: string;
  sizeBytes: number;
  mimeType: string;
  uploadedAt: string;
  application: { id: string; title: string } | null;
  jobOffer: { id: string; title: string } | null;
}

function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

/** Bibliothèque de documents (UC-16) : téléversement contrôlé, téléchargement réservé au propriétaire. */
export function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [applications, setApplications] = useState<ApplicationSummary[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState<string>('CV');
  const [applicationId, setApplicationId] = useState('');
  const [jobOfferId, setJobOfferId] = useState('');
  const [offers, setOffers] = useState<JobOffer[]>([]);
  const [label, setLabel] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const load = useCallback(() => {
    apiRequest<DocumentItem[]>('/api/documents')
      .then(setDocuments)
      .catch((caught: unknown) => setMessage(caught instanceof ApiError ? caught.message : 'Chargement impossible.'));
  }, []);

  useEffect(() => {
    load();
    apiRequest<Page<JobOffer>>('/api/offers?perPage=100').then((page) => setOffers(page.items)).catch(() => setOffers([]));
    apiRequest<Page<ApplicationSummary>>('/api/applications?perPage=100&archived=0')
      .then((page) => setApplications(page.items))
      .catch(() => setApplications([]));
  }, [load]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setErrors({ file: 'Choisissez un fichier.' });
      return;
    }
    setErrors({});
    const body = new FormData();
    body.append('file', file);
    body.append('type', type);
    if (label.trim()) body.append('label', label.trim());
    if (applicationId) body.append('applicationId', applicationId);
    if (jobOfferId) body.append('jobOfferId', jobOfferId);

    try {
      const token = await fetch('/api/csrf-token', { credentials: 'same-origin' }).then((r) => r.json() as Promise<{ token: string }>);
      const response = await fetch('/api/documents', { method: 'POST', body, credentials: 'same-origin', headers: { 'X-CSRF-TOKEN': token.token } });
      if (!response.ok) {
        const problem = (await response.json().catch(() => ({}))) as { title?: string };
        throw new ApiError(response.status, problem.title ?? 'Téléversement impossible.');
      }
      setFile(null);
      setLabel('');
      setJobOfferId('');
      setAnnouncement('Document téléversé.');
      load();
    } catch (caught) {
      setMessage(caught instanceof ApiError ? caught.message : 'Téléversement impossible.');
    }
  }

  async function remove(id: string) {
    try {
      await apiRequest(`/api/documents/${id}`, { method: 'DELETE' });
      setConfirmId(null);
      setAnnouncement('Document supprimé.');
      load();
    } catch (caught) {
      setMessage(caught instanceof ApiError ? caught.message : 'Suppression impossible.');
    }
  }

  return (
    <section className="grid gap-6" aria-labelledby="titre-documents">
      <h1 id="titre-documents">Documents</h1>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {message}
        </p>
      )}

      <form className="grid gap-3 rounded-lg border border-border bg-card p-5" onSubmit={upload} noValidate aria-labelledby="titre-televersement">
        <h2 id="titre-televersement">Téléverser un document</h2>
        <p className="text-xs text-muted-foreground">PDF, DOCX, PNG ou JPEG, 10 Mo maximum. Le type réel du fichier est vérifié.</p>
        <Field label="Fichier (obligatoire)" error={errors.file}>
          {({ id, describedBy, invalid }) => (
            <Input id={id} type="file" accept={ACCEPTED} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          )}
        </Field>
        <Field label="Type">
          {({ id, describedBy }) => (
            <Select id={id} value={type} aria-describedby={describedBy} onChange={(e) => setType(e.target.value)}>
              {DOCUMENT_TYPES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Libellé (facultatif)">
          {({ id, describedBy }) => <Input id={id} value={label} aria-describedby={describedBy} onChange={(e) => setLabel(e.target.value)} />}
        </Field>
        <Field label="Candidature (facultative)">
          {({ id, describedBy }) => (
            <Select id={id} value={applicationId} aria-describedby={describedBy} onChange={(e) => setApplicationId(e.target.value)}>
              <option value="">Aucune (bibliothèque)</option>
              {applications.map((application) => (
                <option key={application.id} value={application.id}>
                  {application.title} — {application.company.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Offre d’emploi (facultative)">
          {({ id, describedBy }) => (
            <Select id={id} value={jobOfferId} aria-describedby={describedBy} onChange={(e) => setJobOfferId(e.target.value)}>
              <option value="">Aucune</option>
              {offers.map((offer) => (
                <option key={offer.id} value={offer.id}>
                  {offer.title} — {offer.company.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit">Téléverser</Button>
        </div>
      </form>

      {documents.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun document pour le moment.</p>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {documents.map((doc) => (
            <li key={doc.id} className="grid gap-1 py-3 text-sm">
              <p>
                <strong>{doc.label}</strong><span className="text-muted-foreground">{doc.type}</span><span className="tabular-nums text-muted-foreground">{formatSize(doc.sizeBytes)}</span>
                {doc.application && <a href={`/candidatures/${doc.application.id}`} className="underline-offset-4 hover:underline">{doc.application.title}</a>}
                {doc.jobOffer && <span className="text-muted-foreground">Offre : {doc.jobOffer.title}</span>}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <a className="inline-flex h-10 items-center rounded-md border border-input bg-card px-4 text-sm font-medium hover:bg-accent" href={`/api/documents/${doc.id}/download`}>
                  Télécharger <span className="sr-only">{doc.label}</span>
                </a>
                {confirmId === doc.id ? (
                  <span className="flex flex-wrap items-center gap-2 text-sm">
                    <span>Supprimer définitivement ?</span>
                    <Button type="button" variant="destructive" onClick={() => void remove(doc.id)}>
                      Supprimer
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setConfirmId(null)}>
                      Annuler
                    </Button>
                  </span>
                ) : (
                  <Button type="button" variant="outline" onClick={() => setConfirmId(doc.id)}>
                    Supprimer <span className="sr-only">{doc.label}</span>
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

