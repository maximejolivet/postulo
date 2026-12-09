import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { label } from '../referential';
import type { Interview, TechnicalTest } from '../types';
import { TextArea } from '@/components/ui/fields';
import { Selector } from '@/components/ui/fields';
import { DateInput } from '@/components/ui/fields';
import { DateTimeInput } from '@/components/ui/fields';
import { TextInput } from '@/components/ui/fields';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';

import { formatDateTime } from '@/lib/dates';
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
const REPORT_TEMPLATE = 'Points abordés :\n- \n\nRessenti :\n\nSuites à donner :\n- ';

function InterviewReport({ initial, onSave }: { initial: string; onSave: (report: string) => void }) {
  const [draft, setDraft] = useState(initial);
  return (
    <div className="grid gap-2">
      <TextArea
        label="Compte rendu"
        rows={2}
        value={draft}
        onChange={setDraft}
        onBlur={() => {
          if (draft !== initial) onSave(draft);
        }}
      />
      {draft.trim() === '' && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          label="Insérer une trame de compte rendu"
          onClick={() => {
            setDraft(REPORT_TEMPLATE);
            onSave(REPORT_TEMPLATE);
          }}
        />
      )}
    </div>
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
                <strong>Entretien {interview.type}</strong><time className="tabular-nums text-muted-foreground" dateTime={interview.startsAt}>{formatDateTime(interview.startsAt)}</time>
                {interview.location && <span className="text-muted-foreground">{interview.location}</span>}
              </p>
              <Selector
                label="Statut"
                options={INTERVIEW_STATUSES.map((value) => ({ value, label: label(value) }))}
                value={interview.status || undefined}
                onChange={(v) => void update(interview, { status: (v ?? '') })}
              />
              <InterviewReport initial={interview.report ?? ''} onSave={(report) => void update(interview, { report })} />
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} noValidate className="flex flex-wrap items-end gap-3" aria-label="Planifier un entretien">
        <Selector
          label="Type"
          options={INTERVIEW_TYPES.map((value) => ({ value, label: label(value) }))}
          value={type || undefined}
          onChange={(v) => setType((v ?? ''))}
        />
        <DateTimeInput
          label="Début (heure de Paris)"
          value={(startsAt || undefined) as ComponentProps<typeof DateTimeInput>['value']}
          onChange={(next) => setStartsAt(next ?? '')}
        />
        <TextInput label="Note" value={location} onChange={setLocation} />
        <Button type="submit" variant="primary" label="Planifier" />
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
              <Selector
                label="Statut"
                options={TEST_STATUSES.map((value) => ({ value, label: label(value) }))}
                value={test.status || undefined}
                onChange={(v) => void update(test, { status: (v ?? '') })}
              />
              <Selector
                label="Résultat"
                options={TEST_RESULTS.map((value) => ({ value, label: label(value) }))}
                value={test.result || undefined}
                onChange={(v) => void update(test, { result: (v ?? '') })}
              />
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
        <Button type="submit" variant="primary" label="Ajouter le test" />
      </form>
    </section>
  );
}
