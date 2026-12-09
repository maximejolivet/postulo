import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '@/app/api';
import { GlobalSearch } from './global-search';

vi.mock('@/app/api', () => ({
  ApiError: class ApiError extends Error {},
  apiRequest: vi.fn(),
}));

const results = {
  applications: [{ id: '3', title: 'Développeur Symfony', subtitle: 'Globex' }],
  companies: [{ id: '5', title: 'Initech', subtitle: 'ESN' }],
  contacts: [],
};

function renderSearch() {
  return render(
    <MemoryRouter>
      <GlobalSearch />
    </MemoryRouter>,
  );
}

describe('GlobalSearch', () => {
  beforeEach(() => {
    vi.mocked(apiRequest).mockReset();
  });

  it('ouvre la recherche avec Ctrl + K', async () => {
    renderSearch();

    fireEvent.keyDown(document, { key: 'k', ctrlKey: true });

    expect(await screen.findByLabelText('Rechercher')).toBeInTheDocument();
  });

  it('affiche les résultats groupés par type, avec un lien vers chaque fiche', async () => {
    vi.mocked(apiRequest).mockResolvedValue(results);
    renderSearch();
    await userEvent.click(screen.getByRole('button', { name: 'Recherche globale (Ctrl ou Cmd + K)' }));

    await userEvent.type(await screen.findByLabelText('Rechercher'), 'init');

    expect(await screen.findByRole('heading', { name: 'Entreprises' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Initech/ })).toHaveAttribute('href', '/entreprises?id=5');
    expect(screen.getByRole('link', { name: /Développeur Symfony/ })).toHaveAttribute('href', '/candidatures/3');
    expect(screen.queryByRole('heading', { name: 'Contacts' })).not.toBeInTheDocument();
    expect(apiRequest).toHaveBeenLastCalledWith('/api/search?q=init');
  });

  it('annonce le nombre de résultats et se parcourt aux flèches', async () => {
    vi.mocked(apiRequest).mockResolvedValue(results);
    renderSearch();
    await userEvent.click(screen.getByRole('button', { name: 'Recherche globale (Ctrl ou Cmd + K)' }));
    const input = await screen.findByLabelText('Rechercher');

    await userEvent.type(input, 'init');
    expect(await screen.findByText('2 résultats.')).toBeInTheDocument();

    const first = screen.getByRole('link', { name: /Développeur Symfony/ });
    const second = screen.getByRole('link', { name: /Initech/ });
    await userEvent.keyboard('{ArrowDown}');
    expect(first).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(second).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    expect(first).toHaveFocus();
  });

  it('garde les résultats affichés pendant la requête suivante', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce(results).mockReturnValueOnce(new Promise(() => undefined));
    renderSearch();
    await userEvent.click(screen.getByRole('button', { name: 'Recherche globale (Ctrl ou Cmd + K)' }));
    const input = await screen.findByLabelText('Rechercher');

    await userEvent.type(input, 'init');
    expect(await screen.findByRole('link', { name: /Initech/ })).toBeInTheDocument();
    await userEvent.type(input, 'x');

    expect(await screen.findByText('Recherche en cours…')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Initech/ })).toBeInTheDocument();
  });

  it('indique quoi saisir avant la première recherche', async () => {
    renderSearch();
    await userEvent.click(screen.getByRole('button', { name: 'Recherche globale (Ctrl ou Cmd + K)' }));

    expect(await screen.findByText('Tapez pour chercher parmi vos candidatures, entreprises et contacts.')).toBeInTheDocument();
  });

  it('annonce l’absence de résultat', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ applications: [], companies: [], contacts: [] });
    renderSearch();
    await userEvent.click(screen.getByRole('button', { name: 'Recherche globale (Ctrl ou Cmd + K)' }));

    await userEvent.type(await screen.findByLabelText('Rechercher'), 'zzz');

    await waitFor(() => expect(screen.getByText('Aucun résultat pour « zzz ».')).toBeInTheDocument());
  });

  it('annonce l’erreur quand la recherche est indisponible', async () => {
    vi.mocked(apiRequest).mockRejectedValue(new Error('réseau'));
    renderSearch();
    await userEvent.click(screen.getByRole('button', { name: 'Recherche globale (Ctrl ou Cmd + K)' }));

    await userEvent.type(await screen.findByLabelText('Rechercher'), 'init');

    expect(await screen.findByRole('alert')).toHaveTextContent('Recherche impossible.');
  });
});
