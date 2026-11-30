import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { Field } from '../components/Field';
import { label } from '../referential';
import type { ApplicationSummary, Page, TaskItem } from '../types';

const TASK_TYPES = ['relance', 'préparation', 'envoi', 'autre'] as const;

/** Tâches et relances (UC-08) : en retard signalé par un texte, pas seulement une couleur (BR-29). */
export function TasksPage() {
  const [status, setStatus] = useState<'open' | 'done' | 'all'>('open');
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await apiRequest<Page<TaskItem>>(`/api/tasks?perPage=100&status=${status}`);
      setTasks(page.items);
      setMessage(null);
    } catch (caught) {
      setMessage(caught instanceof ApiError ? caught.message : 'Chargement impossible.');
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(action: () => Promise<unknown>, success: string) {
    try {
      await action();
      setAnnouncement(success);
      await load();
    } catch (caught) {
      setMessage(caught instanceof ApiError ? caught.message : 'Action impossible.');
    }
  }

  return (
    <section aria-labelledby="titre-taches">
      <div className="toolbar">
        <h1 id="titre-taches">Tâches et relances</h1>
        <div role="group" aria-label="Filtrer" className="segmented">
          {(['open', 'done', 'all'] as const).map((value) => (
            <button key={value} type="button" aria-pressed={status === value} className={status === value ? '' : 'secondary'} onClick={() => setStatus(value)}>
              {value === 'open' ? 'À faire' : value === 'done' ? 'Terminées' : 'Toutes'}
            </button>
          ))}
        </div>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <p role="alert" className="form-error">
          {message}
        </p>
      )}

      <TaskForm onCreated={() => { setAnnouncement('Tâche créée.'); void load(); }} />

      {loading && <p aria-busy="true">Chargement…</p>}
      {!loading && tasks.length === 0 && <p className="empty">Aucune tâche dans cette vue.</p>}
      {!loading && tasks.length > 0 && (
        <ul className="task-list">
          {tasks.map((task) => (
            <li key={task.id} className="task">
              <p>
                <strong>{task.title}</strong> · {label(task.type)} · échéance {task.dueOn}
                {task.overdue && <span className="warning"> · En retard</span>}
                {task.status === 'terminée' && <span> · Terminée</span>}
              </p>
              {task.application && <p className="hint">Candidature : {task.application.title}</p>}
              <div className="actions">
                {task.status === 'terminée' ? (
                  <button type="button" className="secondary" onClick={() => void act(() => apiRequest(`/api/tasks/${task.id}/reopen`, { method: 'POST' }), 'Tâche rouverte.')}>
                    Rouvrir
                  </button>
                ) : (
                  <button type="button" onClick={() => void act(() => apiRequest(`/api/tasks/${task.id}/complete`, { method: 'POST' }), 'Tâche terminée.')}>
                    Marquer terminée
                  </button>
                )}
                <button type="button" className="secondary" onClick={() => void act(() => apiRequest(`/api/tasks/${task.id}`, { method: 'DELETE' }), 'Tâche supprimée.')}>
                  Supprimer
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TaskForm({ onCreated }: { onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<string>('relance');
  const [dueOn, setDueOn] = useState('');
  const [applicationId, setApplicationId] = useState('');
  const [applications, setApplications] = useState<ApplicationSummary[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<Page<ApplicationSummary>>('/api/applications?perPage=100&archived=0')
      .then((page) => setApplications(page.items))
      .catch(() => setApplications([]));
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const local: Record<string, string> = {};
    if (!title.trim()) local.title = 'L’intitulé est obligatoire.';
    if (!dueOn) local.dueOn = 'L’échéance est obligatoire.';
    if (!applicationId) local.applicationId = 'Choisissez la candidature concernée.';
    setErrors(local);
    if (Object.keys(local).length > 0) {
      setFormError('Corrigez les champs signalés.');
      return;
    }
    try {
      await apiRequest('/api/tasks', { method: 'POST', body: { title, type, dueOn, applicationId } });
      setTitle('');
      setDueOn('');
      setFormError(null);
      onCreated();
    } catch (caught) {
      setErrors(caught instanceof ApiError ? caught.errors : {});
      setFormError(caught instanceof ApiError ? caught.message : 'Enregistrement impossible.');
    }
  }

  return (
    <form className="panel" onSubmit={handleSubmit} noValidate aria-labelledby="titre-nouvelle-tache">
      <h2 id="titre-nouvelle-tache">Nouvelle tâche</h2>
      {formError && (
        <p role="alert" className="form-error">
          {formError}
        </p>
      )}
      <Field label="Intitulé (obligatoire)" error={errors.title}>
        {({ id, describedBy, invalid }) => <input id={id} value={title} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => setTitle(e.target.value)} />}
      </Field>
      <Field label="Type">
        {({ id, describedBy }) => (
          <select id={id} value={type} aria-describedby={describedBy} onChange={(e) => setType(e.target.value)}>
            {TASK_TYPES.map((value) => (
              <option key={value} value={value}>
                {label(value)}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Échéance (obligatoire)" error={errors.dueOn}>
        {({ id, describedBy, invalid }) => <input id={id} type="date" value={dueOn} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => setDueOn(e.target.value)} />}
      </Field>
      <Field label="Candidature (obligatoire)" error={errors.applicationId}>
        {({ id, describedBy, invalid }) => (
          <select id={id} value={applicationId} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => setApplicationId(e.target.value)}>
            <option value="">Choisir…</option>
            {applications.map((application) => (
              <option key={application.id} value={application.id}>
                {application.title} — {application.company.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="actions">
        <button type="submit">Ajouter la tâche</button>
      </div>
    </form>
  );
}
