import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from './LoginPage';
import { resetCsrfToken } from '../api';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('LoginPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetCsrfToken();
  });

  it('associe chaque champ à son libellé', () => {
    render(<LoginPage onLogin={() => undefined} />);
    expect(screen.getByLabelText('Adresse email')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Mot de passe')).toHaveAttribute('type', 'password');
  });

  it('annonce un message d’erreur en cas d’identifiants incorrects', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input) === '/api/csrf-token') {
        return jsonResponse(200, { token: 'jeton-test' });
      }
      return jsonResponse(401, { error: 'Invalid credentials.' });
    });
    const onLogin = vi.fn();
    render(<LoginPage onLogin={onLogin} />);

    await userEvent.type(screen.getByLabelText('Adresse email'), 'a@example.test');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'mauvais-mot-de-passe');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Adresse email ou mot de passe incorrect.');
    expect(screen.getByLabelText('Mot de passe')).toHaveAttribute('aria-invalid', 'true');
    expect(onLogin).not.toHaveBeenCalled();
  });

  it('envoie le jeton CSRF et transmet l’utilisateur connecté', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input) === '/api/csrf-token') {
        return jsonResponse(200, { token: 'jeton-test' });
      }
      return jsonResponse(200, {
        id: '1',
        email: 'a@example.test',
        displayName: 'Ada',
        timezone: 'Europe/Paris',
        theme: 'system',
        highContrast: false,
      });
    });
    const onLogin = vi.fn();
    render(<LoginPage onLogin={onLogin} />);

    await userEvent.type(screen.getByLabelText('Adresse email'), 'a@example.test');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'mot-de-passe-long-1');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    await waitFor(() => expect(onLogin).toHaveBeenCalledTimes(1));
    // Le jeton est renouvelé après connexion : la prochaine mutation en demande un nouveau.
    const tokenCalls = fetchSpy.mock.calls.filter(([url]) => url === '/api/csrf-token');
    expect(tokenCalls.length).toBeGreaterThanOrEqual(1);
    const loginCall = fetchSpy.mock.calls.find(([url]) => url === '/api/login');
    expect(loginCall?.[1]?.headers).toMatchObject({ 'X-CSRF-TOKEN': 'jeton-test' });
  });
});
