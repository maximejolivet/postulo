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
    let relationCalls = 0;
    vi.mocked(apiRequest).mockImplementation(async (path) => {
      if (String(path).startsWith('/api/documents')) return [];
      relationCalls += 1;
      if (relationCalls === 1) throw new Error('réseau');
      return { ...company, relations };
    });
    renderDetail();

    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger les relations de cette entreprise.');
    expect(screen.queryByText('Chargement…')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByText('Aucune candidature active.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('liste la médiathèque de l’entreprise avec ses documents', async () => {
    vi.mocked(apiRequest).mockImplementation(async (path) => {
      if (String(path).startsWith('/api/documents?companyId=7')) return [{ id: '3', type: 'CV', label: 'CV 2026', originalName: 'cv.pdf', sizeBytes: 2048, uploadedAt: '2026-12-01T10:00:00Z' }];
      return { ...company, relations };
    });
    renderDetail();

    expect(await screen.findByText('CV 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Télécharger/ })).toHaveAttribute('href', '/api/documents/3/download');
    expect(screen.getByText(/2 Ko/)).toBeInTheDocument();
  });
});
