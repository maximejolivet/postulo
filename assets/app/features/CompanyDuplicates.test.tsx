import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../api';
import { CompanyDuplicates } from './CompanyDuplicates';

vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  apiRequest: vi.fn(),
}));

const group = {
  key: 'acme',
  companies: [
    { id: '1', name: 'Acme', type: 'ESN', hasLogo: false, relations: { applications: 2, contacts: 1, offers: 0 } },
    { id: '2', name: 'ACME SAS', type: 'ESN', hasLogo: false, relations: { applications: 1, contacts: 0, offers: 3 } },
  ],
};

describe('CompanyDuplicates', () => {
  const api = vi.mocked(apiRequest);

  beforeEach(() => api.mockReset());

  it('ne s’affiche pas quand aucun doublon n’est détecté', async () => {
    api.mockResolvedValue([]);
    render(<CompanyDuplicates onMerged={() => {}} />);

    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/companies/duplicates'));
    expect(screen.queryByText('Doublons probables')).not.toBeInTheDocument();
  });

  it('demande une confirmation avant de fusionner, puis envoie la fusion et recharge la liste', async () => {
    const onMerged = vi.fn();
    api.mockResolvedValueOnce([group]).mockResolvedValueOnce({ keptId: 1 }).mockResolvedValueOnce([]);
    render(<CompanyDuplicates onMerged={onMerged} />);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Conserver « Acme »' }));

    // Rien n’est envoyé tant que la fusion n’est pas confirmée.
    expect(api).not.toHaveBeenCalledWith('/api/companies/merge', expect.anything());
    const status = screen.getByRole('status');
    expect(within(status).getByText(/Action irréversible/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmer la fusion' }));

    await waitFor(() => expect(onMerged).toHaveBeenCalledTimes(1));
    expect(api).toHaveBeenCalledWith('/api/companies/merge', { method: 'POST', body: { keepId: '1', dropId: '2' } });
  });

  it('annule la fusion sans appel à l’API', async () => {
    api.mockResolvedValueOnce([group]);
    render(<CompanyDuplicates onMerged={() => {}} />);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Conserver « ACME SAS »' }));
    await user.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(api).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Conserver « Acme »' })).toBeInTheDocument();
  });
});
