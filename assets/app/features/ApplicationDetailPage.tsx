import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, apiRequest } from '../api';
import { ACTIVITY_TYPES, applicationStatusLabel, CLOSING_REASONS, closesApplication, label, stageTag, statusTag } from '../referential';

/** Position « fin de colonne » : le serveur borne la position au nombre de cartes (BR-16). */
import { formatDate, formatDateTime } from '@/lib/dates';
const END_OF_COLUMN = Number.MAX_SAFE_INTEGER;
import type { Activity, ApplicationDetail, HistoryEntry, Stage } from '../types';
import { ApplicationForm } from './ApplicationForm';
import { ApplicationFollowUps } from './ApplicationFollowUps';
import { NextActionCard } from './NextActionCard';
import { MessageTemplatePanel } from './MessageTemplates';
import { CompensationSection } from './CompensationSection';
import { TextArea } from '@/components/ui/fields';
import { Selector } from '@/components/ui/fields';
import { Badge } from '@/components/ui/surfaces';
import { Button } from '@/components/ui/button';
import { SidePanel } from '@/components/admin/side-panel';
import { Card } from '@/components/ui/surfaces';
import { Heading } from '@/components/ui/typography';
import { Text } from '@/components/ui/typography';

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
  const [revision, setRevision] = useState(0);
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
      setRevision((current) => current + 1);
      setHistory(timeline);
      setActivities(acts);
      setStages(stageList.filter((stage) => stage.active));
      setStatus('ready');
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 404) {
        setStatus('notfound');
        return;
      }
      setStatus((current) => (current === 'ready' ? 'ready' : 'error'));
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
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm font-medium text-destructive">
        <span>{message ?? 'Chargement impossible.'}</span>
        <Button variant="secondary" size="sm" onClick={() => void load()} label="Réessayer" />
      </div>
    );
  }

  const statusLabel = applicationStatusLabel(application);

  return (
    <article aria-labelledby="titre-fiche" className="grid gap-6">
      <header className="grid gap-3">
        <Link to="/candidatures" className="w-fit text-sm text-muted-foreground underline-offset-4 hover:underline">
          ← Candidatures
        </Link>
        <div id="titre-fiche"><Heading level={1}>{application.title}</Heading></div>
        <Text tone="secondary">
          {application.company.name}
          {application.endClientCompany && <span className="block text-sm">Pour le client final {application.endClientCompany.name}</span>}
        </Text>
        <div className="flex flex-wrap gap-2" aria-label="Statut">
          <Badge variant={stageTag(application.stage.category)} label={`Étape : ${application.stage.label}`} />
          <Badge variant={statusTag(application.closed, application.archived)} label={statusLabel} />
          {application.priority === 'haute' && <Badge variant="red" label="Priorité haute" />}
          {application.needsFollowUp && <Badge variant="warning" label="À relancer" />}
          {application.sentDateMissing && <Badge variant="warning" label="Date d’envoi manquante" />}
        </div>
      </header>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm font-medium text-destructive">
          <span>{message}</span>
          <Button variant="secondary" size="sm" onClick={() => void load()} label="Réessayer" />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        {/* Résumé et actions avant le contenu : sur petit écran, Modifier et Archiver restent en haut. L'ordre DOM suit l'ordre visuel (clavier). */}
        <aside aria-label="Résumé et actions" className="grid gap-6 lg:order-last">
          <section aria-labelledby="titre-resume"><Card><div className="grid gap-3">
            <div id="titre-resume"><Heading level={2}>Résumé</Heading></div>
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
                <dd className="tabular-nums">{application.sentOn ? formatDate(application.sentOn) : 'Non renseignée'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Offre</dt>
                <dd className="break-words">{application.jobOffer ? <Link to="/offres" className="underline-offset-4 hover:underline">{application.jobOffer.title}</Link> : 'Candidature spontanée'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Contacts</dt>
                <dd>
                  {application.contacts.length > 0 ? (
                    <ul className="flex flex-wrap gap-1.5" aria-label="Contacts impliqués">
                      {application.contacts.map((c) => (
                        <li key={c.id}>
                          <Badge variant="purple" label={c.displayName} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    'Aucun'
                  )}
                </dd>
              </div>
            </dl>
            {application.notes && (
              <div className="grid gap-1 border-t border-border pt-3">
                <h3 className="text-sm text-muted-foreground">Notes</h3>
                <p className="whitespace-pre-wrap break-all text-sm">{application.notes}</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              <Button type="button" variant="secondary" size="sm" onClick={() => setEditing(true)} label="Modifier" />
              {application.archived ? (
                <Button type="button" variant="secondary" size="sm" onClick={() => void run(() => apiRequest(`/api/applications/${application.id}/restore`, { method: 'POST' }), 'Candidature restaurée.')} label="Restaurer" />
              ) : (
                <Button type="button" variant="secondary" size="sm" onClick={() => void run(() => apiRequest(`/api/applications/${application.id}/archive`, { method: 'POST' }), 'Candidature archivée.')} label="Archiver" />
              )}
            </div>
          </div></Card></section>
        </aside>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">
          <SidePanel open={editing} onClose={() => setEditing(false)} title="Modifier la candidature">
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
          </SidePanel>

          <section aria-labelledby="titre-etape"><Card><div className="grid gap-3">
            <div id="titre-etape"><Heading level={2}>Étape</Heading></div>
            <Selector
              label="Changer l’étape"
              options={stages.map((stage) => ({ value: stage.id, label: stage.label }))}
              value={application.stage.id || undefined}
              onChange={(v) => changeStage((v ?? ''))}
            />
            {closingStageId && (
              <div className="grid gap-3 rounded-lg border border-border bg-background p-4" role="group" aria-labelledby="titre-motif">
                <div id="titre-motif"><Heading level={3}>Motif de clôture (obligatoire)</Heading></div>
                <Selector
                  label="Motif"
                  options={CLOSING_REASONS.map((reason) => ({ value: reason, label: label(reason) }))}
                  value={closingReason || undefined}
                  onChange={(v) => setClosingReason((v ?? ''))}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    label="Clôturer"
                    onClick={() => {
                      const stageId = closingStageId;
                      setClosingStageId(null);
                      void run(() => apiRequest(`/api/applications/${application.id}/move`, { method: 'POST', body: { stageId, position: END_OF_COLUMN, closingReason } }), 'Candidature clôturée.');
                    }}
                  />
                  <Button type="button" variant="secondary" onClick={() => setClosingStageId(null)} label="Annuler" />
                </div>
              </div>
            )}
          </div></Card></section>

          <NextActionCard applicationId={application.id} revision={revision} />

          <MessageTemplatePanel applicationTitle={application.title} companyName={application.company.name} />

          <ApplicationFollowUps applicationId={application.id} onChanged={() => void load()} />

          <section aria-labelledby="titre-activites"><Card><div className="grid gap-3">
            <div id="titre-activites"><Heading level={2}>Activités et notes</Heading></div>
            <ActivityForm applicationId={application.id} onAdded={() => { setAnnouncement('Activité ajoutée.'); void load(); }} />
            {activities.length === 0 ? (
              <Text tone="secondary">Aucune activité enregistrée.</Text>
            ) : (
              <ul className="grid gap-4 text-sm">
                {activities.map((activity) => (
                  <li key={activity.id} className="grid gap-1 border-l-2 border-border pl-3">
                    <p className="flex flex-wrap items-baseline gap-2">
                      <strong>{label(activity.type)}</strong>
                      <time className="tabular-nums text-muted-foreground" dateTime={activity.occurredAt}>
                        {formatDateTime(activity.occurredAt)}
                      </time>
                    </p>
                    {activity.content && <p className="whitespace-pre-wrap">{activity.content}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div></Card></section>

          <CompensationSection applicationId={application.id} onChanged={() => void load()} />

          <section aria-labelledby="titre-chrono"><Card><div className="grid gap-3">
            <div id="titre-chrono"><Heading level={2}>Chronologie des étapes</Heading></div>
            {history.length === 0 ? (
              <Text tone="secondary">Aucun changement d’étape.</Text>
            ) : (
              <ol className="grid gap-2 text-sm">
                {history.map((entry, index) => (
                  <li key={`${entry.changedAt}-${index}`} className="flex flex-wrap gap-x-2">
                    <time dateTime={entry.changedAt} className="tabular-nums text-muted-foreground">
                      {formatDateTime(entry.changedAt)}
                    </time>
                    <span>{entry.from ? `${entry.from.label} → ${entry.to.label}` : `Créée à l’étape « ${entry.to.label} »`}</span>
                  </li>
                ))}
              </ol>
            )}
          </div></Card></section>
          <section aria-labelledby="titre-suppression"><Card><div className="grid gap-3">
            <div id="titre-suppression"><Heading level={2}>Supprimer définitivement</Heading></div>
            <Text tone="secondary">La suppression efface la candidature, son historique et ses activités. Cette action est irréversible. Préférez l’archivage.</Text>
            {confirmDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="destructive" size="sm" onClick={() => void deleteApplication()} label="Supprimer définitivement" />
                <Button type="button" variant="secondary" size="sm" onClick={() => setConfirmDelete(false)} label="Annuler" />
              </div>
            ) : (
              <Button type="button" variant="destructive" size="sm" onClick={() => setConfirmDelete(true)} label="Supprimer cette candidature…" />
            )}
          </div></Card></section>
        </div>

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
      <Selector
        label="Type"
        options={ACTIVITY_TYPES.map((value) => ({ value, label: label(value) }))}
        value={type || undefined}
        onChange={(v) => setType((v ?? ''))}
      />
      <TextArea label="Contenu" rows={3} value={content} onChange={setContent} />
      <Button type="submit" variant="primary" isDisabled={saving} label={saving ? 'Ajout…' : 'Ajouter'} />
    </form>
  );
}
