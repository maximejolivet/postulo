import { type FormEvent, useId, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/components/ui/fields';
import { Heading, Text } from '@/components/ui/typography';
import type { CurrentUser } from '../types';

interface LoginPageProps {
  onLogin: (user: CurrentUser) => void;
}

/** Connexion : une colonne, un seul objectif. Les erreurs sont annoncées et rattachées aux champs. */
export function LoginPage({ onLogin }: LoginPageProps) {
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
        <Text as="p" size="md" weight="semibold" tone="secondary">Postulo</Text>
        <Heading level={1}>Connexion</Heading>
      </div>
      <form onSubmit={handleSubmit} noValidate className="grid gap-4">
        {error !== null && (
          <p id={errorId} role="alert" className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">
            {error}
          </p>
        )}
        <TextInput
          label="Adresse email"
          name="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={setEmail}
          invalid={error !== null}
        />
        <TextInput
          label="Mot de passe"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          invalid={error !== null}
        />
        <div className="mt-2">
          <Button type="submit" size="lg" fullWidth isDisabled={pending} label={pending ? 'Connexion en cours…' : 'Se connecter'} />
        </div>
      </form>
    </main>
  );
}
