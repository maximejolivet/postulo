import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { Agenda } from '@/app/types';
import { apiRequest } from '@/app/api';
import { TodoPanel } from './todo-panel';

vi.mock('@/app/api', () => ({
  ApiError: class ApiError extends Error {},
  apiRequest: vi.fn(),
}));

const now = new Date('2026-12-09T10:00:00+01:00');

const agenda: Agenda = {
  period: { from: '2026-12-09', to: '2026-12-15' },
  overdue: [{ kind: 'task', id: '1', title: 'Relancer Acme', date: '2026-12-02', overdue: true, application: { id: '10', title: 'Dev Symfony' } }],
  items: [
    { kind: 'interview', id: '2', title: 'Entretien technique', date: '2026-12-08T09:00:00+01:00', overdue: false, application: { id: '11', title: 'Dev React' } },
    { kind: 'interview', id: '3', title: 'Entretien final', date: '2026-12-10T14:00:00+01:00', overdue: false, application: { id: '12', title: 'Lead Dev' } },
    { kind: 'task', id: '4', title: 'Envoyer le test', date: '2026-12-11', overdue: false, application: null },
  ],
};

function renderPanel(props: Partial<Parameters<typeof TodoPanel>[0]> = {}) {
  return render(
    <MemoryRouter>
      <TodoPanel agenda={agenda} error={null} onRetry={() => undefined} now={now} {...props} />
    </MemoryRouter>,
  );
}

describe('TodoPanel', () => {
  it('liste les relances en retard avec badge et lien vers la candidature', () => {
    renderPanel();

    expect(screen.getByText('En retard (1)')).toBeInTheDocument();
    expect(screen.getByText('En retard', { selector: 'span:not(h3)' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dev Symfony' })).toHaveAttribute('href', '/candidatures/10');
  });

  it('exclut les entretiens déjà passés des prochains jours', () => {
    renderPanel();

    expect(screen.queryByText('Entretien technique')).not.toBeInTheDocument();
    expect(screen.getByText('Entretien final')).toBeInTheDocument();
    expect(screen.getByText('Envoyer le test')).toBeInTheDocument();
  });

  it('affiche les états vides', () => {
    renderPanel({ agenda: { period: agenda.period, overdue: [], items: [] } });

    expect(screen.getByText('Aucune tâche en retard.')).toBeInTheDocument();
    expect(screen.getByText('Rien de planifié sur les 7 prochains jours.')).toBeInTheDocument();
  });

  it('annonce le chargement sans liste', () => {
    renderPanel({ agenda: null });

    expect(screen.getByText('Chargement des tâches à traiter…')).toHaveAttribute('aria-busy', 'true');
  });

  it('affiche l’erreur avec un bouton « Réessayer » qui relance le chargement', async () => {
    const onRetry = vi.fn();
    renderPanel({ agenda: null, error: 'Impossible de charger les tâches à traiter.', onRetry });

    expect(screen.getByRole('alert')).toHaveTextContent('Impossible de charger les tâches à traiter.');
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('marque une tâche faite, puis demande le rechargement', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({});
    const onChanged = vi.fn();
    renderPanel({ onChanged });

    await userEvent.click(screen.getByRole('button', { name: 'Marquer faite : Relancer Acme' }));

    expect(apiRequest).toHaveBeenCalledWith('/api/tasks/1/complete', { method: 'POST' });
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it('propose d’annuler après « Marquer faite », et remet la tâche à faire', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({}).mockResolvedValueOnce({});
    const onChanged = vi.fn();
    renderPanel({ onChanged });

    await userEvent.click(screen.getByRole('button', { name: 'Marquer faite : Relancer Acme' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Annuler : remettre « Relancer Acme » à faire' }));

    expect(apiRequest).toHaveBeenLastCalledWith('/api/tasks/1/reopen', { method: 'POST' });
    expect(onChanged).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: /Annuler : remettre/ })).not.toBeInTheDocument();
  });

  it('annonce l’échec sans recharger la liste', async () => {
    vi.mocked(apiRequest).mockRejectedValueOnce(new Error('réseau'));
    const onChanged = vi.fn();
    renderPanel({ onChanged });

    await userEvent.click(screen.getByRole('button', { name: 'Marquer faite : Envoyer le test' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de marquer la tâche faite.');
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('renvoie vers les candidatures quand des retards ne sont pas affichés', () => {
    const many = Array.from({ length: 7 }, (_, index) => ({ kind: 'task' as const, id: `o${index}`, title: `Relance ${index}`, date: '2026-12-02', overdue: true, application: null }));
    renderPanel({ agenda: { ...agenda, overdue: many } });

    expect(screen.getByText('En retard (7)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Et 2 autre(s) : voir les candidatures.' })).toHaveAttribute('href', '/candidatures');
  });

  it('ne propose pas « Marquer faite » pour un entretien', () => {
    renderPanel();

    expect(screen.queryByRole('button', { name: 'Marquer faite : Entretien final' })).not.toBeInTheDocument();
  });
});
