import { type FormEvent, useState } from 'react';
import { ApiError, apiRequest, resetCsrfToken } from '../api';
import { Field } from '../components/Field';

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

      <section className="panel" aria-labelledby="titre-export">
        <h2 id="titre-export">Exporter mes données</h2>
        <p>Un fichier JSON contient vos entreprises, contacts, offres, candidatures, historiques, activités, tâches, entretiens, tests et propositions. Les fichiers des documents se téléchargent depuis la rubrique Documents.</p>
        <a className="button-link" href="/api/account/export">
          Télécharger l’export (JSON)
        </a>
      </section>

      <section className="panel danger-zone" aria-labelledby="titre-suppression-compte">
        <h2 id="titre-suppression-compte">Supprimer mon compte</h2>
        <p>
          Cette action supprime <strong>définitivement</strong> votre compte, toutes vos données et tous vos fichiers. Elle est irréversible. Pensez à exporter vos données avant.
        </p>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <form onSubmit={handleDelete} noValidate>
          <Field label={`Tapez exactement « ${CONFIRMATION} »`} error={errors.confirm}>
            {({ id, describedBy, invalid }) => <input id={id} value={confirm} autoComplete="off" aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => setConfirm(e.target.value)} />}
          </Field>
          <Field label="Votre mot de passe" error={errors.password}>
            {({ id, describedBy, invalid }) => <input id={id} type="password" autoComplete="current-password" value={password} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => setPassword(e.target.value)} />}
          </Field>
          <div className="actions">
            <button type="submit" className="danger" disabled={confirm !== CONFIRMATION || password === ''}>
              Supprimer définitivement mon compte
            </button>
          </div>
        </form>
      </section>
    </section>
  );
}
