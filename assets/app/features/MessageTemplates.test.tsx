import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest } from '../api';
import { MessageTemplatePanel, MessageTemplatesSection } from './MessageTemplates';

vi.mock('../api', () => ({
  ApiError: class ApiError extends Error {
    readonly errors: Record<string, string>;
    constructor(_status: number, message: string, errors: Record<string, string> = {}) {
      super(message);
      this.errors = errors;
    }
  },
  apiRequest: vi.fn(),
}));

const templates = [{ id: '1', name: 'Relance', body: 'Bonjour {interlocuteur}.' }];

describe('MessageTemplatesSection', () => {
  beforeEach(() => {
    vi.mocked(apiRequest).mockReset();
    vi.mocked(apiRequest).mockResolvedValue(templates);
  });

  it('affiche les modèles existants et l’aide sur les variables', async () => {
    render(<MessageTemplatesSection />);

    expect(await screen.findByText('Relance')).toBeInTheDocument();
    expect(screen.getByText(/\{entreprise\}, \{poste\}, \{interlocuteur\}/)).toBeInTheDocument();
  });

  it('demande une confirmation avant de supprimer un modèle', async () => {
    render(<MessageTemplatesSection />);
    await screen.findByText('Relance');

    await userEvent.click(screen.getByRole('button', { name: 'Supprimer Relance' }));

    expect(apiRequest).not.toHaveBeenCalledWith('/api/message-templates/1', { method: 'DELETE' });
    expect(screen.getByRole('button', { name: 'Confirmer la suppression de Relance' })).toBeInTheDocument();
  });

  it('rattache l’erreur de validation au champ concerné', async () => {
    vi.mocked(apiRequest).mockImplementation(async (_path, options) => {
      if (options?.method === 'POST') throw new ApiError(422, 'Données invalides.', { name: 'Le nom est obligatoire.' });
      return templates;
    });
    render(<MessageTemplatesSection />);
    await screen.findByText('Relance');

    await userEvent.click(screen.getByRole('button', { name: 'Nouveau modèle' }));
    await userEvent.type(screen.getByLabelText('Nom du modèle'), 'Vide');
    await userEvent.type(screen.getByLabelText('Texte'), 'Bonjour.');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Le nom est obligatoire.')).toBeInTheDocument();
    expect(screen.getByLabelText('Nom du modèle')).toHaveAttribute('aria-invalid', 'true');
  });

  it('invite à choisir un modèle avant d’afficher le message', async () => {
    render(<MessageTemplatePanel applicationTitle="Développeur" companyName="Acme" />);

    expect(await screen.findByText('Choisissez un modèle pour voir le message.')).toBeInTheDocument();
  });
});
