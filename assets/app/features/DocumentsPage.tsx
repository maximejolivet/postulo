import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { Field } from '../components/Field';
import type { ApplicationSummary, Page } from '../types';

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
  const [label, setLabel] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const load = useCallback(() => {
    apiRequest<DocumentItem[]>('/api/documents')
      .then(setDocuments)
      .catch((caught: unknown) => setMessage(caught instanceof ApiError ? caught.message : 'Chargement impossible.'));
  }, []);

  useEffect(() => {
    load();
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

    try {
      const token = await fetch('/api/csrf-token', { credentials: 'same-origin' }).then((r) => r.json() as Promise<{ token: string }>);
      const response = await fetch('/api/documents', { method: 'POST', body, credentials: 'same-origin', headers: { 'X-CSRF-TOKEN': token.token } });
      if (!response.ok) {
        const problem = (await response.json().catch(() => ({}))) as { title?: string };
        throw new ApiError(response.status, problem.title ?? 'Téléversement impossible.');
      }
      setFile(null);
      setLabel('');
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
    <section aria-labelledby="titre-documents">
      <h1 id="titre-documents">Documents</h1>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <p role="alert" className="form-error">
          {message}
        </p>
      )}

      <form className="panel" onSubmit={upload} noValidate aria-labelledby="titre-televersement">
        <h2 id="titre-televersement">Téléverser un document</h2>
        <p className="hint">PDF, DOCX, PNG ou JPEG, 10 Mo maximum. Le type réel du fichier est vérifié.</p>
        <Field label="Fichier (obligatoire)" error={errors.file}>
          {({ id, describedBy, invalid }) => (
            <input id={id} type="file" accept={ACCEPTED} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          )}
        </Field>
        <Field label="Type">
          {({ id, describedBy }) => (
            <select id={id} value={type} aria-describedby={describedBy} onChange={(e) => setType(e.target.value)}>
              {DOCUMENT_TYPES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Libellé (facultatif)">
          {({ id, describedBy }) => <input id={id} value={label} aria-describedby={describedBy} onChange={(e) => setLabel(e.target.value)} />}
        </Field>
        <Field label="Candidature (facultative)">
          {({ id, describedBy }) => (
            <select id={id} value={applicationId} aria-describedby={describedBy} onChange={(e) => setApplicationId(e.target.value)}>
              <option value="">Aucune (bibliothèque)</option>
              {applications.map((application) => (
                <option key={application.id} value={application.id}>
                  {application.title} — {application.company.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="actions">
          <button type="submit">Téléverser</button>
        </div>
      </form>

      {documents.length === 0 ? (
        <p className="empty">Aucun document pour le moment.</p>
      ) : (
        <ul className="task-list">
          {documents.map((doc) => (
            <li key={doc.id} className="task">
              <p>
                <strong>{doc.label}</strong> · {doc.type} · {formatSize(doc.sizeBytes)}
                {doc.application && <> · <a href={`/candidatures/${doc.application.id}`}>{doc.application.title}</a></>}
              </p>
              <div className="actions">
                <a className="button-link secondary" href={`/api/documents/${doc.id}/download`}>
                  Télécharger <span className="sr-only">{doc.label}</span>
                </a>
                {confirmId === doc.id ? (
                  <span className="confirm">
                    <span>Supprimer définitivement ?</span>
                    <button type="button" className="danger" onClick={() => void remove(doc.id)}>
                      Supprimer
                    </button>
                    <button type="button" className="secondary" onClick={() => setConfirmId(null)}>
                      Annuler
                    </button>
                  </span>
                ) : (
                  <button type="button" className="secondary" onClick={() => setConfirmId(doc.id)}>
                    Supprimer <span className="sr-only">{doc.label}</span>
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

