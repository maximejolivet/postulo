import { type FormEvent, useState } from 'react';
import { ApiError, apiRequest, resetCsrfToken } from '../api';
import { CheckboxInput, Selector } from '@/components/ui/fields';
import type { CurrentUser } from '../types';
import { TextInput } from '@/components/ui/fields';
import { Button } from '@/components/ui/button';
import { Heading } from '@/components/ui/typography';
import { Card } from '@/components/ui/surfaces';
import { PipelineStagesSettings } from './PipelineStagesSettings';
import { MessageTemplatesSection } from './MessageTemplates';

const CONFIRMATION = 'SUPPRIMER MON COMPTE';

/** Paramètres : export des données et suppression du compte (UC-19). */
const THEMES = [
  { value: 'system', label: 'Suivre le système' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
] as const;

const TIMEZONES = ['Europe/Paris', 'Europe/London', 'Europe/Berlin', 'America/Montreal', 'UTC'] as const;

export function SettingsPage({ onAccountDeleted, user, onPreferencesChanged }: { onAccountDeleted: () => void; user: CurrentUser; onPreferencesChanged: (user: CurrentUser) => void }) {
  const [prefError, setPrefError] = useState<string | null>(null);

  async function savePreferences(patch: { theme?: string; timezone?: string; highContrast?: boolean }) {
    setPrefError(null);
    try {
      await apiRequest('/api/account/preferences', { method: 'PATCH', body: patch });
      onPreferencesChanged({ ...user, ...patch } as CurrentUser);
    } catch (caught) {
      setPrefError(caught instanceof ApiError ? caught.message : 'Enregistrement impossible.');
    }
  }

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function handleDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/account', { method: 'DELETE', body: { confirm, password } });
      resetCsrfToken();
      onAccountDeleted();
    } catch (caught) {
      setErrors(caught instanceof ApiError ? caught.errors : {});
      setError(caught instanceof ApiError ? caught.message : 'Suppression impossible.');
    }
  }

  return (
    <section className="grid gap-6" aria-labelledby="titre-parametres">
      <div id="titre-parametres"><Heading level={1}>Paramètres</Heading></div>

      <section aria-labelledby="titre-apparence"><Card><div className="grid gap-3">
        <div id="titre-apparence"><Heading level={2}>Apparence et fuseau horaire</Heading></div>
        {prefError && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {prefError}
          </p>
        )}
        <Selector
          label="Thème"
          options={THEMES.map((theme) => ({ value: theme.value, label: theme.label }))}
          value={user.theme || undefined}
          onChange={(v) => void savePreferences({ theme: (v ?? '') })}
        />
        <Selector
          label="Fuseau horaire"
          description="Sert au calcul des retards et à l'affichage des horaires d'entretien."
          options={TIMEZONES.map((zone) => ({ value: zone, label: zone }))}
          value={user.timezone || undefined}
          onChange={(v) => void savePreferences({ timezone: (v ?? '') })}
        />
        <CheckboxInput label="Contraste élevé" value={user.highContrast} onChange={(value) => void savePreferences({ highContrast: value })} />
      </div></Card></section>

      <PipelineStagesSettings />

      <MessageTemplatesSection />

      <section aria-labelledby="titre-export"><Card><div className="grid gap-3">
        <div id="titre-export"><Heading level={2}>Exporter mes données</Heading></div>
        <p>Un fichier JSON contient vos entreprises, contacts, offres, candidatures, historiques, activités, tâches, entretiens, tests et propositions.</p>
        <Button variant="primary" href="/api/account/export" label="Télécharger l’export (JSON)" />
      </div></Card></section>

      <section aria-labelledby="titre-suppression-compte"><Card><div className="grid gap-3">
        <div id="titre-suppression-compte"><Heading level={2}>Supprimer mon compte</Heading></div>
        <p>
          Cette action supprime <strong>définitivement</strong> votre compte, toutes vos données et tous vos fichiers. Elle est irréversible. Pensez à exporter vos données avant.
        </p>
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <form onSubmit={handleDelete} noValidate className="grid max-w-xl gap-4">
          <TextInput
            label={`Tapez exactement « ${CONFIRMATION} »`}
            value={confirm}
            autoComplete="off"
            onChange={setConfirm}
            error={errors.confirm}
          />
          <TextInput
            label="Votre mot de passe"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            error={errors.password}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="destructive" isDisabled={confirm !== CONFIRMATION || password === ''} label="Supprimer définitivement mon compte" />
          </div>
        </form>
      </div></Card></section>
    </section>
  );
}
