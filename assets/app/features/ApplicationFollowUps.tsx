import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { Field } from '../components/Field';
import { label } from '../referential';
import type { Interview, TechnicalTest } from '../types';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Select } from '@/components/ui/select';
import { DateInput } from '@astryxdesign/core/DateInput';
import { DateTimeInput } from '@astryxdesign/core/DateTimeInput';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';

const INTERVIEW_TYPES = ['RH', 'technique', 'final', 'autre'] as const;
const INTERVIEW_STATUSES = ['planifié', 'réalisé', 'annulé'] as const;
const TEST_STATUSES = ['à réaliser', 'soumis', 'terminé', 'abandonné'] as const;
const TEST_RESULTS = ['en attente', 'réussi', 'échoué', 'non communiqué'] as const;

/** Relances, entretiens et tests techniques d'une candidature (UC-08, UC-09, UC-10). Indépendants de l'étape (BR-34). */
export function ApplicationFollowUps({ applicationId, onChanged }: { applicationId: string; onChanged: () => void }) {
  return (
    <>
      <InterviewsSection applicationId={applicationId} onChanged={onChanged} />
      <TestsSection applicationId={applicationId} onChanged={onChanged} />
    </>
  );
}

/** Compte rendu d'un entretien : enregistré à la sortie du champ, comme avant la migration. */
function InterviewReport({ initial, onSave }: { initial: string; onSave: (report: string) => void }) {
  const [draft, setDraft] = useState(initial);
  return (
    <TextArea
      label="Compte rendu"
      rows={2}
      value={draft}
      onChange={setDraft}
      onBlur={() => {
        if (draft !== initial) onSave(draft);
      }}
    />
  );
}

function ErrorLine({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="text-sm font-medium text-destructive">
      {message}
    </p>
  ) : null;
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
              <InterviewReport initial={interview.report ?? ''} onSave={(report) => void update(interview, { report })} />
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
                  {label(value)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <DateTimeInput
          label="Début (heure de Paris)"
          value={(startsAt || undefined) as ComponentProps<typeof DateTimeInput>['value']}
          onChange={(next) => setStartsAt(next ?? '')}
        />
        <TextInput label="Lieu ou URL" value={location} onChange={setLocation} />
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
        <TextInput label="Plateforme" value={platform} onChange={setPlatform} />
        <DateInput
          label="Échéance"
          value={(dueOn || undefined) as ComponentProps<typeof DateInput>['value']}
          onChange={(next) => setDueOn(next ?? '')}
        />
        <Button type="submit">Ajouter le test</Button>
      </form>
    </section>
  );
}
