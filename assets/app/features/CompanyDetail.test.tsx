import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../api';
import type { Company } from '../types';
import { CompanyDetail } from './CompanyDetail';

vi.mock('../api', () => ({
  ApiError: class ApiError extends Error {},
  apiRequest: vi.fn(),
}));

const company = { id: '7', name: 'Acme', type: 'editeur', sector: null, city: null, country: null, website: null, notes: null, hasLogo: false, updatedAt: '2026-12-01T10:00:00Z' } as unknown as Company;
const relations = { lastExchangeAt: null, applications: [], contacts: [], offers: [] };

function renderDetail() {
  return render(
    <MemoryRouter>
      <CompanyDetail company={company} onChanged={() => undefined} />
    </MemoryRouter>,
  );
}

describe('CompanyDetail', () => {
  beforeEach(() => {
    vi.mocked(apiRequest).mockReset();
  });

  it('affiche une erreur distincte du chargement, puis recharge les relations', async () => {
    vi.mocked(apiRequest).mockRejectedValueOnce(new Error('réseau')).mockResolvedValueOnce({ ...company, relations });
    renderDetail();

    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger les relations de cette entreprise.');
    expect(screen.queryByText('Chargement…')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByText('Aucune candidature active.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
