import { type FormEvent, useId, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { CurrentUser } from '../types';

interface LoginPageProps {
  onLogin: (user: CurrentUser) => void;
}

/** Connexion : une colonne, un seul objectif. Les erreurs sont annoncées et rattachées aux champs. */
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
      const user = await apiRequest<CurrentUser>('/api/login', { method: 'POST', body: { email, password } });
      onLogin(user);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Connexion impossible. Vérifiez votre réseau.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main id="contenu" className="mx-auto grid min-h-screen w-full max-w-sm content-center gap-8 px-4 py-12">
      <div className="grid gap-2">
        <p className="font-serif text-2xl font-semibold tracking-tight">Postulo</p>
        <h1 className="text-xl">Connexion</h1>
      </div>
      <form onSubmit={handleSubmit} noValidate className="grid gap-4">
        {error !== null && (
          <p id={errorId} role="alert" className="rounded-md border border-destructive/50 bg-destructive/5 px-3 py-2 text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <div className="grid gap-1.5">
          <Label htmlFor={emailId}>Adresse email</Label>
          <Input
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
        <div className="grid gap-1.5">
          <Label htmlFor={passwordId}>Mot de passe</Label>
          <Input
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
        <Button type="submit" disabled={pending} className="mt-2 h-11">
          {pending ? 'Connexion en cours…' : 'Se connecter'}
        </Button>
      </form>
    </main>
  );
}
