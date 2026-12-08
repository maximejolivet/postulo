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
import { Badge } from '@astryxdesign/core/Badge';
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

  const statusLabel = application.closed ? `Clôturée : ${label(application.closingReason ?? '')}` : application.archived ? 'Archivée' : 'Active';

  return (
    <article aria-labelledby="titre-fiche" className="grid gap-6">
      <header className="grid gap-3">
        <Link to="/candidatures" className="w-fit text-sm text-muted-foreground underline-offset-4 hover:underline">
          ← Candidatures
        </Link>
        <h1 id="titre-fiche">{application.title}</h1>
        <p className="text-muted-foreground">
          {application.company.name}
          {application.endClientCompany && <span className="block text-sm">Pour le client final {application.endClientCompany.name}</span>}
        </p>
        <div className="flex flex-wrap gap-2" aria-label="Statut">
          <Badge variant="neutral" label={`Étape : ${application.stage.label}`} />
          <Badge variant={application.closed ? 'neutral' : 'info'} label={statusLabel} />
          {application.priority === 'haute' && <Badge variant="neutral" label="Priorité haute" />}
          {application.needsFollowUp && <Badge variant="warning" label="À relancer" />}
          {application.sentDateMissing && <Badge variant="warning" label="Date d’envoi manquante" />}
        </div>
      </header>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {message}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="grid min-w-0 gap-6">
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
              <div className="grid gap-3 rounded-lg border border-border bg-background p-4" role="group" aria-labelledby="titre-motif">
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

          <ApplicationFollowUps applicationId={application.id} onChanged={() => void load()} />

          <section aria-labelledby="titre-activites" className="grid gap-3 rounded-lg border border-border bg-card p-5">
            <h2 id="titre-activites">Activités et notes</h2>
            <ActivityForm applicationId={application.id} onAdded={() => { setAnnouncement('Activité ajoutée.'); void load(); }} />
            {activities.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune activité enregistrée.</p>
            ) : (
              <ul className="grid gap-4 text-sm">
                {activities.map((activity) => (
                  <li key={activity.id} className="grid gap-1 border-l-2 border-border pl-3">
                    <p className="flex flex-wrap items-baseline gap-2">
                      <strong>{label(activity.type)}</strong>
                      <time className="tabular-nums text-muted-foreground" dateTime={activity.occurredAt}>
                        {new Date(activity.occurredAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}
                      </time>
                    </p>
                    {activity.content && <p className="whitespace-pre-wrap">{activity.content}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <CompensationSection applicationId={application.id} onChanged={() => void load()} />

          <section aria-labelledby="titre-chrono" className="grid gap-3 rounded-lg border border-border bg-card p-5">
            <h2 id="titre-chrono">Chronologie des étapes</h2>
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun changement d’étape.</p>
            ) : (
              <ol className="grid gap-2 text-sm">
                {history.map((entry, index) => (
                  <li key={`${entry.changedAt}-${index}`} className="flex flex-wrap gap-x-2">
                    <time dateTime={entry.changedAt} className="tabular-nums text-muted-foreground">
                      {new Date(entry.changedAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}
                    </time>
                    <span>{entry.from ? `${entry.from.label} → ${entry.to.label}` : `Créée à l’étape « ${entry.to.label} »`}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside aria-label="Résumé et actions" className="grid gap-6">
          <section aria-labelledby="titre-resume" className="grid gap-3 rounded-lg border border-border bg-card p-5">
            <h2 id="titre-resume">Résumé</h2>
            <dl className="grid gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Origine · canal</dt>
                <dd>
                  {label(application.origin)} · {application.channel}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Mode de recrutement</dt>
                <dd>{label(application.recruitmentMode)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Date d’envoi</dt>
                <dd className="tabular-nums">{application.sentOn ?? 'Non renseignée'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Offre</dt>
                <dd>{application.jobOffer ? <Link to="/offres" className="underline-offset-4 hover:underline">{application.jobOffer.title}</Link> : 'Candidature spontanée'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Contacts</dt>
                <dd>{application.contacts.length > 0 ? application.contacts.map((c) => c.displayName).join(', ') : 'Aucun'}</dd>
              </div>
            </dl>
            {application.notes && (
              <div className="grid gap-1 border-t border-border pt-3">
                <h3 className="text-sm text-muted-foreground">Notes</h3>
                <p className="whitespace-pre-wrap text-sm">{application.notes}</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing((current) => !current)}>
                {editing ? 'Fermer la modification' : 'Modifier'}
              </Button>
              {application.archived ? (
                <Button type="button" variant="outline" size="sm" onClick={() => void run(() => apiRequest(`/api/applications/${application.id}/restore`, { method: 'POST' }), 'Candidature restaurée.')}>
                  Restaurer
                </Button>
              ) : (
                <Button type="button" variant="outline" size="sm" onClick={() => void run(() => apiRequest(`/api/applications/${application.id}/archive`, { method: 'POST' }), 'Candidature archivée.')}>
                  Archiver
                </Button>
              )}
            </div>
          </section>

          <section aria-labelledby="titre-suppression" className="grid gap-3 rounded-lg border border-destructive/50 bg-card p-5">
            <h2 id="titre-suppression" className="text-base">Supprimer définitivement</h2>
            <p className="text-sm text-muted-foreground">La suppression efface la candidature, son historique et ses activités. Cette action est irréversible. Préférez l’archivage.</p>
            {confirmDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="destructive" size="sm" onClick={() => void deleteApplication()}>
                  Supprimer définitivement
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setConfirmDelete(false)}>
                  Annuler
                </Button>
              </div>
            ) : (
              <Button type="button" variant="destructive" size="sm" className="w-fit" onClick={() => setConfirmDelete(true)}>
                Supprimer cette candidature…
              </Button>
            )}
          </section>
        </aside>
      </div>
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
