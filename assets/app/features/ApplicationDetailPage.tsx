import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, apiRequest } from '../api';
import { Field } from '../components/Field';
import { ACTIVITY_TYPES, CLOSING_REASONS, closesApplication, label } from '../referential';

/** Position « fin de colonne » : le serveur borne la position au nombre de cartes (BR-16). */
const END_OF_COLUMN = Number.MAX_SAFE_INTEGER;
import type { Activity, ApplicationDetail, HistoryEntry, Stage } from '../types';
import { ApplicationForm } from './ApplicationForm';
import { ApplicationFollowUps } from './ApplicationFollowUps';
import { CompensationSection } from './CompensationSection';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';

/** Fiche candidature : résumé, étape, chronologie, activités, archivage et suppression (UC-05 à UC-11). */
export function ApplicationDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState<ApplicationDetail | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'notfound' | 'error'>('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [closingStageId, setClosingStageId] = useState<string | null>(null);
  const [closingReason, setClosingReason] = useState<string>(CLOSING_REASONS[0]);

  const load = useCallback(async () => {
    try {
      const [detail, timeline, acts, stageList] = await Promise.all([
        apiRequest<ApplicationDetail>(`/api/applications/${id}`),
        apiRequest<HistoryEntry[]>(`/api/applications/${id}/history`),
        apiRequest<Activity[]>(`/api/applications/${id}/activities`),
        apiRequest<Stage[]>('/api/pipeline-stages'),
      ]);
      setApplication(detail);
      setHistory(timeline);
      setActivities(acts);
      setStages(stageList.filter((stage) => stage.active));
      setStatus('ready');
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 404) {
        setStatus('notfound');
        return;
      }
      setStatus('error');
      setMessage(caught instanceof ApiError ? caught.message : 'Chargement impossible.');
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(action: () => Promise<unknown>, success: string) {
    setMessage(null);
    try {
      await action();
      setAnnouncement(success);
      await load();
    } catch (caught) {
      setMessage(caught instanceof ApiError ? caught.message : 'Action impossible. Réessayez.');
    }
  }

  async function deleteApplication() {
    try {
      await apiRequest(`/api/applications/${id}`, { method: 'DELETE', body: { confirm: true } });
      navigate('/candidatures', { replace: true });
    } catch (caught) {
      setMessage(caught instanceof ApiError ? caught.message : 'Suppression impossible.');
    }
  }

  function changeStage(stageId: string) {
    const stage = stages.find((item) => item.id === stageId);
    if (!stage || !application) {
      return;
    }
    if (closesApplication(stage.category)) {
      setClosingStageId(stageId);
      return;
    }
    void run(() => apiRequest(`/api/applications/${application.id}/move`, { method: 'POST', body: { stageId, position: END_OF_COLUMN } }), `Étape changée : ${stage.label}.`);
  }

  if (status === 'notfound') {
    return (
      <section className="grid gap-3">
        <h1>Candidature introuvable</h1>
        <p>Elle n’existe pas ou ne vous appartient pas.</p>
        <Link to="/candidatures">Retour aux candidatures</Link>
      </section>
    );
  }
  if (status === 'loading') {
    return <p aria-busy="true" className="text-sm text-muted-foreground">Chargement…</p>;
  }
  if (status === 'error' || !application) {
    return (
      <p role="alert" className="text-sm font-medium text-destructive">
        {message ?? 'Chargement impossible.'}
      </p>
    );
  }

  return (
    <article aria-labelledby="titre-fiche" className="grid gap-6">
      <p>
        <Link to="/candidatures">← Candidatures</Link>
      </p>
      <h1 id="titre-fiche">{application.title}</h1>
      <p className="text-muted-foreground">
        {application.company.name}
        {application.endClientCompany && <span className="block text-sm">Pour le client final {application.endClientCompany.name}</span>}
      </p>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {message}
        </p>
      )}
      {application.archived && <p className="text-sm font-semibold text-signal">Cette candidature est archivée.</p>}
      {application.sentDateMissing && <p className="text-sm font-semibold text-signal">Étape avancée sans date d’envoi renseignée.</p>}
      {application.needsFollowUp && <p className="text-sm font-semibold text-signal">À relancer : une relance est due.</p>}

      <section aria-labelledby="titre-resume" className="grid gap-3 rounded-lg border border-border bg-card p-5">
        <h2 id="titre-resume">Résumé</h2>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
          <dt>Étape</dt>
          <dd>{application.stage.label}</dd>
          <dt>Statut</dt>
          <dd>{application.closed ? `Clôturée : ${application.closingReason}` : application.archived ? 'Archivée' : 'Active'}</dd>
          <dt>Origine</dt>
          <dd>{label(application.origin)}</dd>
          <dt>Canal</dt>
          <dd>{application.channel}</dd>
          <dt>Mode de recrutement</dt>
          <dd>{label(application.recruitmentMode)}</dd>
          <dt>Priorité</dt>
          <dd>{label(application.priority)}</dd>
          <dt>Date d’envoi</dt>
          <dd>{application.sentOn ?? 'Non renseignée'}</dd>
          <dt>Offre</dt>
          <dd>{application.jobOffer ? <Link to="/offres">{application.jobOffer.title}</Link> : 'Candidature spontanée'}</dd>
          <dt>Contacts</dt>
          <dd>{application.contacts.length > 0 ? application.contacts.map((c) => c.displayName).join(', ') : 'Aucun'}</dd>
        </dl>
        {application.notes && (
          <>
            <h3>Notes</h3>
            <p className="whitespace-pre-wrap text-sm">{application.notes}</p>
          </>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={() => setEditing((current) => !current)}>
            {editing ? 'Fermer la modification' : 'Modifier'}
          </Button>
          {application.archived ? (
            <Button type="button" variant="outline" onClick={() => void run(() => apiRequest(`/api/applications/${application.id}/restore`, { method: 'POST' }), 'Candidature restaurée.')}>
              Restaurer
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={() => void run(() => apiRequest(`/api/applications/${application.id}/archive`, { method: 'POST' }), 'Candidature archivée.')}>
              Archiver
            </Button>
          )}
        </div>
      </section>

      {editing && (
        <ApplicationForm
          mode="edit"
          application={application}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            setAnnouncement('Candidature modifiée.');
            void load();
          }}
        />
      )}

      <section aria-labelledby="titre-etape" className="grid gap-3 rounded-lg border border-border bg-card p-5">
        <h2 id="titre-etape">Étape</h2>
        <Field label="Changer l’étape">
          {({ id: fieldId, describedBy }) => (
            <Select id={fieldId} value={application.stage.id} aria-describedby={describedBy} onChange={(event) => changeStage(event.target.value)}>
              {stages.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {closingStageId && (
          <div className="grid gap-3 rounded-lg border border-border bg-card p-4" role="group" aria-labelledby="titre-motif">
            <h3 id="titre-motif">Motif de clôture (obligatoire)</h3>
            <Field label="Motif">
              {({ id: fieldId, describedBy }) => (
                <Select id={fieldId} value={closingReason} aria-describedby={describedBy} onChange={(event) => setClosingReason(event.target.value)}>
                  {CLOSING_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {label(reason)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={() => {
                  const stageId = closingStageId;
                  setClosingStageId(null);
                  void run(() => apiRequest(`/api/applications/${application.id}/move`, { method: 'POST', body: { stageId, position: END_OF_COLUMN, closingReason } }), 'Candidature clôturée.');
                }}
              >
                Clôturer
              </Button>
              <Button type="button" variant="outline" onClick={() => setClosingStageId(null)}>
                Annuler
              </Button>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="titre-chrono" className="grid gap-3 rounded-lg border border-border bg-card p-5">
        <h2 id="titre-chrono">Chronologie des étapes</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun changement d’étape.</p>
        ) : (
          <ol className="grid list-decimal gap-1 pl-5 text-sm">
            {history.map((entry, index) => (
              <li key={`${entry.changedAt}-${index}`}>
                <time dateTime={entry.changedAt}>{new Date(entry.changedAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}</time>
                {' — '}
                {entry.from ? `${entry.from.label} → ${entry.to.label}` : `Créée à l’étape « ${entry.to.label} »`}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="titre-activites" className="grid gap-3 rounded-lg border border-border bg-card p-5">
        <h2 id="titre-activites">Activités et notes</h2>
        <ActivityForm applicationId={application.id} onAdded={() => { setAnnouncement('Activité ajoutée.'); void load(); }} />
        {activities.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune activité enregistrée.</p>
        ) : (
          <ul className="grid gap-3 text-sm">
            {activities.map((activity) => (
              <li key={activity.id}>
                <p>
                  <strong>{label(activity.type)}</strong>{' '}<time className="tabular-nums text-muted-foreground" dateTime={activity.occurredAt}>{new Date(activity.occurredAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}</time>
                </p>
                {activity.content && <p className="whitespace-pre-wrap text-sm">{activity.content}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ApplicationFollowUps applicationId={application.id} onChanged={() => void load()} />

      <CompensationSection applicationId={application.id} onChanged={() => void load()} />

      <section aria-labelledby="titre-suppression" className="grid gap-3 rounded-lg border border-destructive/50 bg-card p-5">
        <h2 id="titre-suppression">Supprimer définitivement</h2>
        <p>La suppression efface la candidature, son historique et ses activités. Cette action est irréversible. Préférez l’archivage.</p>
        {confirmDelete ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="destructive" onClick={() => void deleteApplication()}>
              Supprimer définitivement
            </Button>
            <Button type="button" variant="outline" onClick={() => setConfirmDelete(false)}>
              Annuler
            </Button>
          </div>
        ) : (
          <Button type="button" variant="destructive" onClick={() => setConfirmDelete(true)}>
            Supprimer cette candidature…
          </Button>
        )}
      </section>
    </article>
  );
}

function ActivityForm({ applicationId, onAdded }: { applicationId: string; onAdded: () => void }) {
  const [type, setType] = useState<string>('note');
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiRequest(`/api/applications/${applicationId}/activities`, { method: 'POST', body: { type, content: content.trim() === '' ? null : content } });
      setContent('');
      onAdded();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Ajout impossible.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mb-2 grid gap-3 border-b border-border pb-4" aria-label="Ajouter une activité">
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <Field label="Type">
        {({ id, describedBy }) => (
          <Select id={id} value={type} aria-describedby={describedBy} onChange={(event) => setType(event.target.value)}>
            {ACTIVITY_TYPES.map((value) => (
              <option key={value} value={value}>
                {label(value)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Contenu">
        {({ id, describedBy }) => (
          <Textarea id={id} rows={3} value={content} aria-describedby={describedBy} onChange={(event) => setContent(event.target.value)} />
        )}
      </Field>
      <Button type="submit" disabled={saving}>
        {saving ? 'Ajout…' : 'Ajouter'}
      </Button>
    </form>
  );
}
