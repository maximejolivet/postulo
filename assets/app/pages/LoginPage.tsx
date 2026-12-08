import { type FormEvent, useId, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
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
        <Text type="large" weight="semibold" as="p">Postulo</Text>
        <Heading level={1}>Connexion</Heading>
      </div>
      <form onSubmit={handleSubmit} noValidate className="grid gap-4">
        {error !== null && (
          <p id={errorId} role="alert" className="rounded-md border border-destructive/50 bg-destructive/5 px-3 py-2 text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <TextInput
          label="Adresse email"
          htmlName="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={setEmail}
          status={error !== null ? { type: 'error' } : undefined}
        />
        <TextInput
          label="Mot de passe"
          htmlName="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          status={error !== null ? { type: 'error' } : undefined}
        />
        <div className="mt-2">
          <Button type="submit" variant="primary" size="lg" isDisabled={pending} label={pending ? 'Connexion en cours…' : 'Se connecter'} width="100%" />
        </div>
      </form>
    </main>
  );
}
