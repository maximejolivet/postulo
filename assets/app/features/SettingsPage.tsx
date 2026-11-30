import { type FormEvent, useState } from 'react';
import { ApiError, apiRequest, resetCsrfToken } from '../api';
import { Field } from '../components/Field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const CONFIRMATION = 'SUPPRIMER MON COMPTE';

/** Paramètres : export des données et suppression du compte (UC-19). */
export function SettingsPage({ onAccountDeleted }: { onAccountDeleted: () => void }) {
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
    <section aria-labelledby="titre-parametres">
      <h1 id="titre-parametres">Paramètres</h1>

      <section className="grid gap-3 rounded-lg border border-border bg-card p-5" aria-labelledby="titre-export">
        <h2 id="titre-export">Exporter mes données</h2>
        <p>Un fichier JSON contient vos entreprises, contacts, offres, candidatures, historiques, activités, tâches, entretiens, tests et propositions. Les fichiers des documents se téléchargent depuis la rubrique Documents.</p>
        <a className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90" href="/api/account/export">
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
        <form onSubmit={handleDelete} noValidate>
          <Field label={`Tapez exactement « ${CONFIRMATION} »`} error={errors.confirm}>
            {({ id, describedBy, invalid }) => <Input id={id} value={confirm} autoComplete="off" aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => setConfirm(e.target.value)} />}
          </Field>
          <Field label="Votre mot de passe" error={errors.password}>
            {({ id, describedBy, invalid }) => <Input id={id} type="password" autoComplete="current-password" value={password} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => setPassword(e.target.value)} />}
          </Field>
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
