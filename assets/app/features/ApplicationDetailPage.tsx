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
      <section>
        <h1>Candidature introuvable</h1>
        <p>Elle n’existe pas ou ne vous appartient pas.</p>
        <Link to="/candidatures">Retour aux candidatures</Link>
      </section>
    );
  }
  if (status === 'loading') {
    return <p aria-busy="true">Chargement…</p>;
  }
  if (status === 'error' || !application) {
    return (
      <p role="alert" className="form-error">
        {message ?? 'Chargement impossible.'}
      </p>
    );
  }

  return (
    <article aria-labelledby="titre-fiche" className="detail">
      <p>
        <Link to="/candidatures">← Candidatures</Link>
      </p>
      <h1 id="titre-fiche">{application.title}</h1>
      <p className="lead">
        {application.company.name}
        {application.endClientCompany && <> · pour le client final {application.endClientCompany.name}</>}
      </p>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <p role="alert" className="form-error">
          {message}
        </p>
      )}
      {application.archived && <p className="warning">Cette candidature est archivée.</p>}
      {application.sentDateMissing && <p className="warning">Étape avancée sans date d’envoi renseignée.</p>}
      {application.needsFollowUp && <p className="warning">À relancer : une relance est due.</p>}

      <section aria-labelledby="titre-resume" className="panel">
        <h2 id="titre-resume">Résumé</h2>
        <dl className="facts">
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
            <p className="notes">{application.notes}</p>
          </>
        )}
        <div className="actions">
          <button type="button" className="secondary" onClick={() => setEditing((current) => !current)}>
            {editing ? 'Fermer la modification' : 'Modifier'}
          </button>
          {application.archived ? (
            <button type="button" className="secondary" onClick={() => void run(() => apiRequest(`/api/applications/${application.id}/restore`, { method: 'POST' }), 'Candidature restaurée.')}>
              Restaurer
            </button>
          ) : (
            <button type="button" className="secondary" onClick={() => void run(() => apiRequest(`/api/applications/${application.id}/archive`, { method: 'POST' }), 'Candidature archivée.')}>
              Archiver
            </button>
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

      <section aria-labelledby="titre-etape" className="panel">
        <h2 id="titre-etape">Étape</h2>
        <Field label="Changer l’étape">
          {({ id: fieldId, describedBy }) => (
            <select id={fieldId} value={application.stage.id} aria-describedby={describedBy} onChange={(event) => changeStage(event.target.value)}>
              {stages.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        {closingStageId && (
          <div className="panel inner" role="group" aria-labelledby="titre-motif">
            <h3 id="titre-motif">Motif de clôture (obligatoire)</h3>
            <Field label="Motif">
              {({ id: fieldId, describedBy }) => (
                <select id={fieldId} value={closingReason} aria-describedby={describedBy} onChange={(event) => setClosingReason(event.target.value)}>
                  {CLOSING_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {label(reason)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <div className="actions">
              <button
                type="button"
                onClick={() => {
                  const stageId = closingStageId;
                  setClosingStageId(null);
                  void run(() => apiRequest(`/api/applications/${application.id}/move`, { method: 'POST', body: { stageId, position: END_OF_COLUMN, closingReason } }), 'Candidature clôturée.');
                }}
              >
                Clôturer
              </button>
              <button type="button" className="secondary" onClick={() => setClosingStageId(null)}>
                Annuler
              </button>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="titre-chrono" className="panel">
        <h2 id="titre-chrono">Chronologie des étapes</h2>
        {history.length === 0 ? (
          <p className="empty">Aucun changement d’étape.</p>
        ) : (
          <ol className="timeline">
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

      <section aria-labelledby="titre-activites" className="panel">
        <h2 id="titre-activites">Activités et notes</h2>
        <ActivityForm applicationId={application.id} onAdded={() => { setAnnouncement('Activité ajoutée.'); void load(); }} />
        {activities.length === 0 ? (
          <p className="empty">Aucune activité enregistrée.</p>
        ) : (
          <ul className="activities">
            {activities.map((activity) => (
              <li key={activity.id}>
                <p>
                  <strong>{label(activity.type)}</strong> · <time dateTime={activity.occurredAt}>{new Date(activity.occurredAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}</time>
                </p>
                {activity.content && <p className="notes">{activity.content}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ApplicationFollowUps applicationId={application.id} onChanged={() => void load()} />

      <CompensationSection applicationId={application.id} onChanged={() => void load()} />

      <section aria-labelledby="titre-suppression" className="panel danger-zone">
        <h2 id="titre-suppression">Supprimer définitivement</h2>
        <p>La suppression efface la candidature, son historique et ses activités. Cette action est irréversible. Préférez l’archivage.</p>
        {confirmDelete ? (
          <div className="actions">
            <button type="button" className="danger" onClick={() => void deleteApplication()}>
              Supprimer définitivement
            </button>
            <button type="button" className="secondary" onClick={() => setConfirmDelete(false)}>
              Annuler
            </button>
          </div>
        ) : (
          <button type="button" className="danger" onClick={() => setConfirmDelete(true)}>
            Supprimer cette candidature…
          </button>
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
    <form onSubmit={handleSubmit} className="activity-form" aria-label="Ajouter une activité">
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <Field label="Type">
        {({ id, describedBy }) => (
          <select id={id} value={type} aria-describedby={describedBy} onChange={(event) => setType(event.target.value)}>
            {ACTIVITY_TYPES.map((value) => (
              <option key={value} value={value}>
                {label(value)}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Contenu">
        {({ id, describedBy }) => (
          <textarea id={id} rows={3} value={content} aria-describedby={describedBy} onChange={(event) => setContent(event.target.value)} />
        )}
      </Field>
      <button type="submit" disabled={saving}>
        {saving ? 'Ajout…' : 'Ajouter'}
      </button>
    </form>
  );
}
