import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../api';
import { NextActionCard } from './NextActionCard';

vi.mock('../api', () => ({
  ApiError: class ApiError extends Error {},
  apiRequest: vi.fn(),
}));

const page = (items: unknown[]) => ({ items, total: items.length, page: 1, perPage: 100 });

describe('NextActionCard', () => {
  beforeEach(() => {
    vi.mocked(apiRequest).mockReset();
  });

  it('affiche la tâche en retard comme prochaine action', async () => {
    vi.mocked(apiRequest).mockImplementation(async (path: string) => {
      if (path.startsWith('/api/tasks')) {
        return page([{ id: '7', title: 'Relancer Acme', type: 'relance', status: 'à faire', dueOn: '2026-12-02', overdue: true, completedAt: null, application: null, company: null }]);
      }
      return [];
    });

    render(<NextActionCard applicationId="10" revision={0} />);

    expect(await screen.findByText('Relancer Acme')).toBeInTheDocument();
    expect(screen.getByText('En retard')).toBeInTheDocument();
    expect(apiRequest).toHaveBeenCalledWith('/api/tasks?applicationId=10&status=open&perPage=100');
  });

  it('affiche « Aucune action planifiée » quand il n’y a rien à venir', async () => {
    vi.mocked(apiRequest).mockImplementation(async (path: string) => (path.startsWith('/api/tasks') ? page([]) : []));

    render(<NextActionCard applicationId="10" revision={0} />);

    expect(await screen.findByText(/^Aucune action planifiée\./)).toBeInTheDocument();
  });

  it('annonce l’erreur de chargement', async () => {
    vi.mocked(apiRequest).mockRejectedValue(new Error('réseau'));

    render(<NextActionCard applicationId="10" revision={0} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger la prochaine action.');
  });
});
