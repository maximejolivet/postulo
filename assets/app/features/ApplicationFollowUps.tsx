import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { Field } from '../components/Field';
import { label } from '../referential';
import type { Interview, Page, TaskItem, TechnicalTest } from '../types';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const INTERVIEW_TYPES = ['RH', 'technique', 'final', 'autre'] as const;
const INTERVIEW_STATUSES = ['planifié', 'réalisé', 'annulé'] as const;
const TEST_STATUSES = ['à réaliser', 'soumis', 'terminé', 'abandonné'] as const;
const TEST_RESULTS = ['en attente', 'réussi', 'échoué', 'non communiqué'] as const;

/** Relances, entretiens et tests techniques d'une candidature (UC-08, UC-09, UC-10). Indépendants de l'étape (BR-34). */
export function ApplicationFollowUps({ applicationId, onChanged }: { applicationId: string; onChanged: () => void }) {
  return (
    <>
      <TasksSection applicationId={applicationId} onChanged={onChanged} />
      <InterviewsSection applicationId={applicationId} onChanged={onChanged} />
      <TestsSection applicationId={applicationId} onChanged={onChanged} />
    </>
  );
}

function ErrorLine({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="text-sm font-medium text-destructive">
      {message}
    </p>
  ) : null;
}

function TasksSection({ applicationId, onChanged }: { applicationId: string; onChanged: () => void }) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [title, setTitle] = useState('');
  const [dueOn, setDueOn] = useState('');
  const [type, setType] = useState<string>('relance');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    apiRequest<Page<TaskItem>>(`/api/tasks?perPage=100&status=all&applicationId=${applicationId}`)
      .then((page) => setTasks(page.items))
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : 'Chargement impossible.'));
  }, [applicationId]);

  useEffect(load, [load]);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !dueOn) {
      setError('L’intitulé et l’échéance sont obligatoires.');
      return;
    }
    try {
      await apiRequest('/api/tasks', { method: 'POST', body: { title, type, dueOn, applicationId } });
      setTitle('');
      setDueOn('');
      setError(null);
      load();
      onChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Ajout impossible.');
    }
  }

  async function toggle(task: TaskItem) {
    try {
      await apiRequest(`/api/tasks/${task.id}/${task.status === 'terminée' ? 'reopen' : 'complete'}`, { method: 'POST' });
      load();
      onChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Action impossible.');
    }
  }

  return (
    <section aria-labelledby="titre-relances" className="grid gap-3 rounded-lg border border-border bg-card p-5">
      <h2 id="titre-relances">Relances et tâches</h2>
      <ErrorLine message={error} />
      {tasks.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune tâche pour cette candidature.</p>
      ) : (
        <ul>
          {tasks.map((task) => (
            <li key={task.id} className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-medium">{task.title}</span><span className="text-muted-foreground">{label(task.type)}</span><span className="text-muted-foreground">échéance {task.dueOn}</span>
              {task.overdue && <span className="font-semibold text-signal">En retard</span>}
              {task.status === 'terminée' && <span className="text-muted-foreground">Terminée</span>}{' '}
              <Button type="button" variant="outline" onClick={() => void toggle(task)}>
                {task.status === 'terminée' ? 'Rouvrir' : 'Terminer'}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} noValidate className="flex flex-wrap items-end gap-3" aria-label="Ajouter une tâche">
        <Field label="Intitulé">
          {({ id, describedBy }) => <Input id={id} value={title} aria-describedby={describedBy} onChange={(e) => setTitle(e.target.value)} />}
        </Field>
        <Field label="Type">
          {({ id, describedBy }) => (
            <Select id={id} value={type} aria-describedby={describedBy} onChange={(e) => setType(e.target.value)}>
              {['relance', 'préparation', 'envoi', 'autre'].map((value) => (
                <option key={value} value={value}>
                  {label(value)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Échéance">
          {({ id, describedBy }) => <Input id={id} type="date" value={dueOn} aria-describedby={describedBy} onChange={(e) => setDueOn(e.target.value)} />}
        </Field>
        <Button type="submit">Ajouter</Button>
      </form>
    </section>
  );
}

function InterviewsSection({ applicationId, onChanged }: { applicationId: string; onChanged: () => void }) {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [type, setType] = useState<string>('RH');
  const [startsAt, setStartsAt] = useState('');
  const [location, setLocation] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    apiRequest<Interview[]>(`/api/applications/${applicationId}/interviews`)
      .then(setInterviews)
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : 'Chargement impossible.'));
  }, [applicationId]);

  useEffect(load, [load]);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!startsAt) {
      setError('Le début est obligatoire.');
      return;
    }
    try {
      await apiRequest(`/api/applications/${applicationId}/interviews`, {
        method: 'POST',
        body: { type, startsAt: new Date(startsAt).toISOString(), location: location || null },
      });
      setStartsAt('');
      setLocation('');
      setError(null);
      load();
      onChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Ajout impossible.');
    }
  }

  async function update(interview: Interview, patch: Record<string, unknown>) {
    try {
      await apiRequest(`/api/interviews/${interview.id}`, { method: 'PATCH', body: patch });
      load();
      onChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Mise à jour impossible.');
    }
  }

  return (
    <section aria-labelledby="titre-entretiens" className="grid gap-3 rounded-lg border border-border bg-card p-5">
      <h2 id="titre-entretiens">Entretiens</h2>
      <ErrorLine message={error} />
      {interviews.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun entretien planifié.</p>
      ) : (
        <ul className="grid gap-3 text-sm">
          {interviews.map((interview) => (
            <li key={interview.id}>
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <strong>Entretien {interview.type}</strong><time className="tabular-nums text-muted-foreground" dateTime={interview.startsAt}>{new Date(interview.startsAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}</time>
                {interview.location && <span className="text-muted-foreground">{interview.location}</span>}
              </p>
              <Field label="Statut">
                {({ id, describedBy }) => (
                  <Select id={id} value={interview.status} aria-describedby={describedBy} onChange={(e) => void update(interview, { status: e.target.value })}>
                    {INTERVIEW_STATUSES.map((value) => (
                      <option key={value} value={value}>
                        {label(value)}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Compte rendu">
                {({ id, describedBy }) => (
                  <Textarea
                    id={id}
                    rows={2}
                    defaultValue={interview.report ?? ''}
                    aria-describedby={describedBy}
                    onBlur={(e) => {
                      if (e.target.value !== (interview.report ?? '')) void update(interview, { report: e.target.value });
                    }}
                  />
                )}
              </Field>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} noValidate className="flex flex-wrap items-end gap-3" aria-label="Planifier un entretien">
        <Field label="Type">
          {({ id, describedBy }) => (
            <Select id={id} value={type} aria-describedby={describedBy} onChange={(e) => setType(e.target.value)}>
              {INTERVIEW_TYPES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Début (heure de Paris)">
          {({ id, describedBy }) => <Input id={id} type="datetime-local" value={startsAt} aria-describedby={describedBy} onChange={(e) => setStartsAt(e.target.value)} />}
        </Field>
        <Field label="Lieu ou URL">
          {({ id, describedBy }) => <Input id={id} value={location} aria-describedby={describedBy} onChange={(e) => setLocation(e.target.value)} />}
        </Field>
        <Button type="submit">Planifier</Button>
      </form>
    </section>
  );
}

function TestsSection({ applicationId, onChanged }: { applicationId: string; onChanged: () => void }) {
  const [tests, setTests] = useState<TechnicalTest[]>([]);
  const [platform, setPlatform] = useState('');
  const [dueOn, setDueOn] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    apiRequest<TechnicalTest[]>(`/api/applications/${applicationId}/technical-tests`)
      .then(setTests)
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : 'Chargement impossible.'));
  }, [applicationId]);

  useEffect(load, [load]);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await apiRequest(`/api/applications/${applicationId}/technical-tests`, { method: 'POST', body: { platform: platform || null, dueOn: dueOn || null } });
      setPlatform('');
      setDueOn('');
      setError(null);
      load();
      onChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Ajout impossible.');
    }
  }

  async function update(test: TechnicalTest, patch: Record<string, string>) {
    try {
      await apiRequest(`/api/technical-tests/${test.id}`, { method: 'PATCH', body: patch });
      load();
      onChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Mise à jour impossible.');
    }
  }

  return (
    <section aria-labelledby="titre-tests" className="grid gap-3 rounded-lg border border-border bg-card p-5">
      <h2 id="titre-tests">Tests techniques</h2>
      <ErrorLine message={error} />
      {tests.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun test technique.</p>
      ) : (
        <ul>
          {tests.map((test) => (
            <li key={test.id}>
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-medium">{test.platform ?? 'Test'}</span><span className="text-muted-foreground">échéance {test.dueOn ?? 'non fixée'}</span>
                {test.overdue && <span className="font-semibold text-signal">En retard</span>}
              </p>
              <Field label="Statut">
                {({ id, describedBy }) => (
                  <Select id={id} value={test.status} aria-describedby={describedBy} onChange={(e) => void update(test, { status: e.target.value })}>
                    {TEST_STATUSES.map((value) => (
                      <option key={value} value={value}>
                        {label(value)}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Résultat">
                {({ id, describedBy }) => (
                  <Select id={id} value={test.result} aria-describedby={describedBy} onChange={(e) => void update(test, { result: e.target.value })}>
                    {TEST_RESULTS.map((value) => (
                      <option key={value} value={value}>
                        {label(value)}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} noValidate className="flex flex-wrap items-end gap-3" aria-label="Ajouter un test technique">
        <Field label="Plateforme">
          {({ id, describedBy }) => <Input id={id} value={platform} aria-describedby={describedBy} onChange={(e) => setPlatform(e.target.value)} />}
        </Field>
        <Field label="Échéance">
          {({ id, describedBy }) => <Input id={id} type="date" value={dueOn} aria-describedby={describedBy} onChange={(e) => setDueOn(e.target.value)} />}
        </Field>
        <Button type="submit">Ajouter le test</Button>
      </form>
    </section>
  );
}
