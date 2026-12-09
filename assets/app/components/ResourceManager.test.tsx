import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetCsrfToken } from '../api';
import { ResourceManager } from './ResourceManager';

interface Item {
  id: string;
  name: string;
}

function json(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function renderManager() {
  return render(
    <MemoryRouter>
    <ResourceManager<Item>
      title="Entreprises"
      endpoint="/api/companies"
      itemLabel="Entreprise"
      emptyText="Vide"
      columns={[{ label: 'Nom', render: (item) => item.name }]}
      fields={[{ name: 'name', label: 'Nom', required: true }]}
    />
    </MemoryRouter>,
  );
}

describe('ResourceManager', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetCsrfToken();
  });

  it('refuse un champ obligatoire vide sans appeler l’API', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, { items: [], total: 0, page: 1, perPage: 100 }));
    renderManager();
    await screen.findByText('Vide');

    await userEvent.click(screen.getByRole('button', { name: 'Nouveau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    // Le message d'erreur et l'annonce partagent le même texte : deux nœuds attendus.
    expect((await screen.findAllByText('Le champ « Nom » est obligatoire.')).length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Nom (obligatoire)')).toHaveAttribute('aria-invalid', 'true');
    expect(fetchSpy.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('rattache les erreurs de l’API à leur champ', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      if (String(input) === '/api/csrf-token') {
        return json(200, { token: 'jeton' });
      }
      if (init?.method === 'POST') {
        return json(422, { title: 'Données invalides.', status: 422, errors: { name: 'Ce nom est déjà utilisé.' } });
      }
      return json(200, { items: [], total: 0, page: 1, perPage: 100 });
    });
    renderManager();
    await screen.findByText('Vide');

    await userEvent.click(screen.getByRole('button', { name: 'Nouveau' }));
    await userEvent.type(screen.getByLabelText('Nom (obligatoire)'), 'Acme');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(screen.getAllByText('Ce nom est déjà utilisé.').length).toBeGreaterThan(0));
    expect(screen.getAllByRole('alert').some((node) => node.textContent?.includes('Données invalides.'))).toBe(true);
  });

  it('demande une confirmation avant de supprimer', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      if (String(input) === '/api/csrf-token') {
        return json(200, { token: 'jeton' });
      }
      if (init?.method === 'DELETE') {
        return new Response(null, { status: 204 });
      }
      return json(200, { items: [{ id: '1', name: 'Acme' }], total: 1, page: 1, perPage: 100 });
    });
    renderManager();
    await screen.findByText('Acme');

    await userEvent.click(screen.getByRole('button', { name: 'Supprimer Acme' }));
    expect(fetchSpy.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false);
    expect(screen.getByText('Confirmer la suppression ?')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Supprimer définitivement' }));
    await waitFor(() => expect(fetchSpy.mock.calls.some(([url, init]) => url === '/api/companies/1' && init?.method === 'DELETE')).toBe(true));
  });
});
