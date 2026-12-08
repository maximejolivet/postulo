import { type FormEvent, useState } from 'react';
import { ApiError, apiRequest, resetCsrfToken } from '../api';
import { Selector } from '@astryxdesign/core/Selector';
import type { CurrentUser } from '../types';
import { getStyle, saveStyle, type StyleChoice } from '@/lib/style';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Button } from '@/components/ui/button';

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
  const [style, setStyle] = useState<StyleChoice>(() => getStyle());

  async function savePreferences(patch: { theme?: string; timezone?: string }) {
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
      <h1 id="titre-parametres">Paramètres</h1>

      <section className="grid gap-3 rounded-lg border border-border bg-card p-5" aria-labelledby="titre-apparence">
        <h2 id="titre-apparence">Apparence et fuseau horaire</h2>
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
          label="Style d’affichage"
          description="Préférence de ce navigateur : Notion est plus sobre, avec des lignes au lieu de cadres."
          options={[{ value: 'standard', label: 'Standard' }, { value: 'notion', label: 'Notion' }]}
          value={style || undefined}
          onChange={(v) => { const next = (v ?? '') as StyleChoice; saveStyle(next); setStyle(next); }}
        />
        <Selector
          label="Fuseau horaire"
          description="Sert au calcul des retards et à l'affichage des horaires d'entretien."
          options={TIMEZONES.map((zone) => ({ value: zone, label: zone }))}
          value={user.timezone || undefined}
          onChange={(v) => void savePreferences({ timezone: (v ?? '') })}
        />
      </section>

      <section className="grid gap-3 rounded-lg border border-border bg-card p-5" aria-labelledby="titre-export">
        <h2 id="titre-export">Exporter mes données</h2>
        <p>Un fichier JSON contient vos entreprises, contacts, offres, candidatures, historiques, activités, tâches, entretiens, tests et propositions. Les fichiers des documents se téléchargent depuis la rubrique Documents.</p>
        <a className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 justify-self-start" href="/api/account/export">
          Télécharger l’export (JSON)
        </a>
      </section>

      <section className="grid gap-3 rounded-lg border border-destructive/50 bg-card p-5" aria-labelledby="titre-suppression-compte">
        <h2 id="titre-suppression-compte">Supprimer mon compte</h2>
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
            status={errors.confirm ? { type: 'error', message: errors.confirm } : undefined}
          />
          <TextInput
            label="Votre mot de passe"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            status={errors.password ? { type: 'error', message: errors.password } : undefined}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="destructive" disabled={confirm !== CONFIRMATION || password === ''}>
              Supprimer définitivement mon compte
            </Button>
          </div>
        </form>
      </section>
    </section>
  );
}
