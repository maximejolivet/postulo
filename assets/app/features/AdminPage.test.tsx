import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminPage } from './AdminPage';
import { apiRequest } from '../api';
import type { AdminAccount } from '../types';

vi.mock('../api', () => ({
  ApiError: class ApiError extends Error {
    errors: Record<string, string> = {};
  },
  apiRequest: vi.fn(),
}));

const accounts: AdminAccount[] = [
  { id: '1', email: 'ada@example.test', displayName: 'Ada Lovelace', isAdmin: false, createdAt: '2026-11-01T10:00:00Z', lastLoginAt: null, applications: 3, documents: 2 },
  { id: '2', email: 'admin@example.test', displayName: 'Administratrice', isAdmin: true, createdAt: '2026-10-01T10:00:00Z', lastLoginAt: '2026-12-01T08:00:00Z', applications: 0, documents: 0 },
];

/** Réponses API par route : la page ne reçoit que des métadonnées de compte (BR-01). */
function mockApi(overrides: Partial<Record<string, unknown>> = {}) {
  vi.mocked(apiRequest).mockImplementation((url: string, options?: { method?: string }) => {
    if (options?.method === undefined && url === '/api/admin/accounts') return Promise.resolve({ items: accounts });
    if (url in overrides) return Promise.resolve(overrides[url]);
    return Promise.resolve({});
  });
}

describe('AdminPage (back office)', () => {
  beforeAll(() => {
    // jsdom n'implémente pas <dialog> : le Drawer s'en sert pour ouvrir le panneau.
    HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
      this.open = false;
    };
  });

  beforeEach(() => {
    vi.mocked(apiRequest).mockReset();
    window.localStorage.clear();
  });

  it('affiche les comptes avec leurs compteurs, sans contenu personnel', async () => {
    mockApi();
    render(<AdminPage />);

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('ada@example.test')).toBeInTheDocument();
    expect(screen.getByText('Administrateur')).toBeInTheDocument();
    expect(screen.getByText('2 sur 2')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Candidatures' })).toBeInTheDocument();
  });

  it('filtre les comptes par nom ou adresse et met le compteur à jour', async () => {
    mockApi();
    render(<AdminPage />);
    await screen.findByText('Ada Lovelace');

    fireEvent.change(screen.getByRole('searchbox', { name: 'Filtrer les comptes par nom ou adresse email' }), { target: { value: 'ada' } });

    expect(screen.getByText('1 sur 2')).toBeInTheDocument();
    expect(screen.queryByText('Administratrice')).not.toBeInTheDocument();
  });

  it('refuse la création tant que les champs obligatoires ne sont pas remplis', async () => {
    mockApi();
    render(<AdminPage />);
    await screen.findByText('Ada Lovelace');

    fireEvent.click(screen.getByRole('button', { name: 'Créer un compte' }));
    const form = await screen.findByRole('form', { name: 'Créer un compte' });
    fireEvent.submit(form);

    expect(await screen.findByText('L’adresse email est obligatoire.')).toBeInTheDocument();
    expect(screen.getByText('Le nom est obligatoire.')).toBeInTheDocument();
    expect(screen.getByText('Au moins 12 caractères.')).toBeInTheDocument();
    expect(vi.mocked(apiRequest).mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false);
  });

  it('supprime un compte seulement après confirmation explicite', async () => {
    mockApi();
    render(<AdminPage />);
    await screen.findByText('Ada Lovelace');

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer ada@example.test' }));
    expect(screen.getByText('Supprimer définitivement ce compte et ses fichiers ?')).toBeInTheDocument();
    expect(vi.mocked(apiRequest).mock.calls.some(([, options]) => options?.method === 'DELETE')).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(() =>
      expect(vi.mocked(apiRequest)).toHaveBeenCalledWith('/api/admin/accounts/1', { method: 'DELETE', body: { confirm: true } }),
    );
  });

  it('n’active l’enregistrement du mot de passe qu’à partir de 12 caractères', async () => {
    mockApi();
    render(<AdminPage />);
    await screen.findByText('Ada Lovelace');

    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser le mot de passe de ada@example.test' }));
    const save = screen.getByRole('button', { name: 'Enregistrer' });
    const field = screen.getByLabelText('Nouveau mot de passe');
    // Le bouton désactivé reste focusable (aria-disabled), comme dans le reste de l'interface.
    expect(save).toHaveAttribute('aria-disabled', 'true');

    fireEvent.change(field, { target: { value: 'court' } });
    expect(save).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(save);
    expect(vi.mocked(apiRequest).mock.calls.some(([url]) => String(url).includes('/password'))).toBe(false);

    fireEvent.change(field, { target: { value: 'mot-de-passe-12' } });
    expect(save).not.toHaveAttribute('aria-disabled', 'true');
    expect(within(screen.getByRole('table')).getAllByRole('row').length).toBeGreaterThan(1);
  });
});
