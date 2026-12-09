import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { DashboardActions } from '@/app/types';
import { ActionsPanel } from './actions-panel';

const actions: DashboardActions = {
  interviewsWithoutReport: {
    count: 6,
    items: [{ id: '1', title: 'Entretien RH', startsAt: '2026-12-03T09:00:00Z', application: { id: '10', title: 'Dev Symfony' } }],
  },
  dormant: {
    count: 1,
    afterDays: 14,
    items: [{ id: '20', title: 'Lead Dev', company: 'Acme', updatedAt: '2026-11-01T08:00:00Z' }],
  },
};

function renderPanel(value: DashboardActions) {
  return render(
    <MemoryRouter>
      <ActionsPanel actions={value} />
    </MemoryRouter>,
  );
}

describe('ActionsPanel', () => {
  it('liste les comptes rendus à rédiger avec le total et un lien vers la candidature', () => {
    renderPanel(actions);

    expect(screen.getByText('Comptes rendus à rédiger (6)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dev Symfony' })).toHaveAttribute('href', '/candidatures/10');
    expect(screen.getByText('Et 5 autre(s), dans la liste des candidatures.')).toBeInTheDocument();
  });

  it('explique le critère des candidatures dormantes', () => {
    renderPanel(actions);

    expect(screen.getByText('Candidatures dormantes (1)')).toBeInTheDocument();
    expect(screen.getByText('Aucune modification depuis plus de 14 jours et aucune tâche ouverte.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Lead Dev' })).toHaveAttribute('href', '/candidatures/20');
  });

  it('affiche les états vides', () => {
    renderPanel({
      interviewsWithoutReport: { count: 0, items: [] },
      dormant: { count: 0, afterDays: 14, items: [] },
    });

    expect(screen.getByText('Tous vos entretiens passés ont un compte rendu.')).toBeInTheDocument();
    expect(screen.getByText('Aucune candidature dormante.')).toBeInTheDocument();
  });
});
