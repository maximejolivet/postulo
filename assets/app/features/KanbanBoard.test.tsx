import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { ApplicationSummary, BoardColumn, Stage } from '../types';
import { KanbanBoard, type MoveRequest } from './KanbanBoard';

function application(id: string, title: string, stageId: string, stageLabel: string): ApplicationSummary {
  return {
    id,
    title,
    jobOffer: null,
    company: { id: '10', name: 'Acme', hasLogo: false, updatedAt: '2026-01-01T00:00:00+00:00' },
    endClientCompany: null,
    stage: { id: stageId, label: stageLabel, category: 'ouverte' },
    origin: 'spontanée',
    channel: 'email',
    recruitmentMode: 'direct',
    priority: 'normale',
    kanbanPosition: 0,
    sentOn: null,
    closed: false,
    closingReason: null,
    archived: false,
    sentDateMissing: false,
    needsFollowUp: false,
    updatedAt: '2026-11-30T10:00:00+00:00',
  };
}

const stages: Stage[] = [
  { id: '1', label: 'À contacter', category: 'ouverte', position: 1, active: true, sentDateRequired: true, applicationCount: 0 },
  { id: '2', label: 'Refusé', category: 'perdue', position: 2, active: true, sentDateRequired: true, applicationCount: 0 },
];

const columns: BoardColumn[] = [
  { id: '1', label: 'À contacter', category: 'ouverte', applications: [application('100', 'Développeur', '1', 'À contacter'), application('101', 'Data', '1', 'À contacter')] },
  { id: '2', label: 'Refusé', category: 'perdue', applications: [] },
];

function renderBoard(onRequestMove: (request: MoveRequest) => void) {
  return render(
    <MemoryRouter>
      <KanbanBoard columns={columns} stages={stages} onRequestMove={onRequestMove} />
    </MemoryRouter>,
  );
}

describe('KanbanBoard', () => {
  it('affiche chaque colonne avec son nombre de cartes et sa catégorie en texte', () => {
    renderBoard(vi.fn());

    expect(screen.getByRole('heading', { name: /À contacter/ })).toHaveTextContent('(2)');
    expect(screen.getByRole('heading', { name: /Refusé/ })).toHaveTextContent('Perdue');
  });

  it('propose une alternative clavier : changer l’étape depuis la carte, en fin de colonne cible', async () => {
    const onRequestMove = vi.fn();
    renderBoard(onRequestMove);

    await userEvent.click(within(screen.getByRole('group', { name: 'Étape de Développeur' })).getByRole('radio', { name: 'Refusé' }));

    expect(onRequestMove).toHaveBeenCalledWith(expect.objectContaining({ targetStageId: '2', position: 0 }));
    expect(onRequestMove.mock.calls[0]?.[0].application.id).toBe('100');
  });

  it('n’envoie rien quand l’étape ne change pas', async () => {
    const onRequestMove = vi.fn();
    renderBoard(onRequestMove);

    await userEvent.click(within(screen.getByRole('group', { name: 'Étape de Développeur' })).getByRole('radio', { name: 'À contacter' }));

    expect(onRequestMove).not.toHaveBeenCalled();
  });

  it('fournit un bouton de déplacement nommé, distinct du lien vers la fiche', () => {
    renderBoard(vi.fn());

    expect(screen.getAllByRole('button', { name: /Déplacer « Développeur »/ })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Développeur' })).toHaveAttribute('href', '/candidatures/100');
  });
});
