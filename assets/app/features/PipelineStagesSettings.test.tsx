import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../api';
import { PipelineStagesSettings } from './PipelineStagesSettings';

vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  apiRequest: vi.fn(),
}));

const stage = (id: string, label: string, position: number, extra: Partial<{ active: boolean; applicationCount: number; sentDateRequired: boolean; category: string }> = {}) => ({
  id,
  label,
  position,
  category: 'ouverte',
  active: true,
  sentDateRequired: true,
  applicationCount: 0,
  ...extra,
});

const stages = [
  stage('1', 'À contacter', 0),
  stage('2', 'Entretien technique', 1, { applicationCount: 2 }),
  stage('3', 'Refusé', 2, { category: 'perdue' }),
];

describe('PipelineStagesSettings', () => {
  const api = vi.mocked(apiRequest);

  beforeEach(() => api.mockReset());

  it('désactive « Monter » sur la première étape et « Descendre » sur la dernière', async () => {
    api.mockResolvedValueOnce(stages);
    render(<PipelineStagesSettings />);

    // Button signale la désactivation par aria-disabled, pour rester focusable.
    expect(await screen.findByRole('button', { name: 'Monter l’étape À contacter' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: 'Descendre l’étape Refusé' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('2 candidature(s)')).toBeInTheDocument();
  });

  it('envoie le nouvel ordre complet quand une étape remonte', async () => {
    const user = userEvent.setup();
    api.mockResolvedValueOnce(stages).mockResolvedValueOnce({}).mockResolvedValueOnce([stages[1], stages[0], stages[2]]);
    render(<PipelineStagesSettings />);

    await user.click(await screen.findByRole('button', { name: 'Monter l’étape Entretien technique' }));

    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/pipeline-stages/order', { method: 'POST', body: { ids: ['2', '1', '3'] } }));
    expect(await screen.findByRole('status')).toHaveTextContent('Ordre enregistré.');
  });

  it('exige une étape de réaffectation avant de désactiver une étape utilisée', async () => {
    const user = userEvent.setup();
    api.mockResolvedValueOnce(stages).mockResolvedValueOnce({}).mockResolvedValueOnce(stages);
    render(<PipelineStagesSettings />);

    const rows = await screen.findAllByRole('listitem');
    await user.click(within(rows[1]).getByRole('button', { name: 'Désactiver' }));

    const confirm = screen.getByRole('button', { name: 'Confirmer la désactivation' });
    expect(confirm).toHaveAttribute('aria-disabled', 'true');

    await user.click(screen.getAllByText('Choisir une étape')[0]);
    await user.click(screen.getByRole('radio', { name: 'À contacter' }));
    expect(confirm).not.toHaveAttribute('aria-disabled', 'true');
    await user.click(confirm);

    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/pipeline-stages/2/disable', { method: 'POST', body: { reassignTo: '1' } }));
  });

  it('ajoute une étape avec son libellé et sa catégorie', async () => {
    const user = userEvent.setup();
    api.mockResolvedValueOnce(stages).mockResolvedValueOnce({}).mockResolvedValueOnce(stages);
    render(<PipelineStagesSettings />);

    await screen.findByRole('list', { name: 'Étapes du pipeline' });
    await user.type(screen.getByRole('textbox', { name: 'Libellé' }), 'Relance J+7');
    await user.click(screen.getByRole('button', { name: 'Ajouter l’étape' }));

    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/pipeline-stages', { method: 'POST', body: { label: 'Relance J+7', category: 'ouverte' } }));
  });

  it('affiche un message d’erreur générique si l’opération échoue', async () => {
    const user = userEvent.setup();
    api.mockResolvedValueOnce(stages).mockRejectedValueOnce(new Error('réseau'));
    render(<PipelineStagesSettings />);

    await user.click(await screen.findByRole('button', { name: 'Descendre l’étape À contacter' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Opération impossible.');
  });
});
