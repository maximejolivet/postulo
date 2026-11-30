import { type FormEvent, useId, useState } from 'react';
import { ApiError, apiRequest, resetCsrfToken } from '../api';
import type { CurrentUser } from '../types';

interface LoginPageProps {
  onLogin: (user: CurrentUser) => void;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const emailId = useId();
  const passwordId = useId();
  const errorId = useId();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const user = await apiRequest<CurrentUser>('/api/login', {
        method: 'POST',
        body: { email, password },
      });
      // La session est renouvelée à la connexion : le jeton CSRF précédent n'est plus valide.
      resetCsrfToken();
      onLogin(user);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Connexion impossible. Vérifiez votre réseau.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main id="contenu" className="login">
      <h1>Connexion</h1>
      <form onSubmit={handleSubmit} noValidate>
        {error !== null && (
          <p id={errorId} role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="field">
          <label htmlFor={emailId}>Adresse email</label>
          <input
            id={emailId}
            name="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={error !== null}
            aria-describedby={error !== null ? errorId : undefined}
          />
        </div>
        <div className="field">
          <label htmlFor={passwordId}>Mot de passe</label>
          <input
            id={passwordId}
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={error !== null}
            aria-describedby={error !== null ? errorId : undefined}
          />
        </div>
        <button type="submit" disabled={pending}>
          {pending ? 'Connexion en cours…' : 'Se connecter'}
        </button>
      </form>
    </main>
  );
}
