import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Dashboard } from '@/app/types';
import { StatCards, StatCardsSkeleton } from './stat-cards';

const dashboard: Dashboard = {
  period: { from: '2026-09-01', to: '2026-11-30' },
  activeApplications: 5,
  sent: { count: 4, responded: 1, responseRate: 0.25, withInterview: 2, interviewRate: 0.5 },
  upcomingInterviews: 3,
  followUps: { due: 4, overdue: 2 },
  proposals: { live: 1 },
  byChannel: [],
  byOrigin: [],
  actions: { interviewsWithoutReport: { count: 0, items: [] }, dormant: { count: 0, afterDays: 14, items: [] } },
};

describe('StatCards', () => {
  it('affiche les sept indicateurs avec leurs valeurs et dénominateurs', () => {
    render(<StatCards data={dashboard} />);

    expect(screen.getByText('Taux d’entretien')).toBeInTheDocument();
    expect(screen.getByText('50 %')).toBeInTheDocument();
    expect(screen.getByText('2 avec entretien sur 4 envoi(s)')).toBeInTheDocument();
    expect(screen.getByText('Entretiens à venir')).toBeInTheDocument();
    expect(screen.getByText('Propositions en cours')).toBeInTheDocument();
    expect(screen.getByText('Reçues, en négociation ou acceptées')).toBeInTheDocument();
    expect(screen.getByText('2 en retard')).toBeInTheDocument();
  });

  it('affiche « — » pour un taux d’entretien à dénominateur nul, jamais 0 %', () => {
    render(<StatCards data={{ ...dashboard, sent: { ...dashboard.sent, count: 0, interviewRate: null, withInterview: 0, responseRate: null, responded: 0 } }} />);

    expect(screen.getAllByText('—')).toHaveLength(2);
    expect(screen.queryByText('0 %')).not.toBeInTheDocument();
  });

  it('donne la définition de chaque indicateur derrière « Comment c’est calculé »', () => {
    render(<StatCards data={dashboard} />);

    const toggles = screen.getAllByText('Comment c’est calculé');
    expect(toggles).toHaveLength(7);
    expect(screen.getByText(/Entretiens planifiés dont le début est dans le futur/)).toBeInTheDocument();
  });
});

describe('StatCardsSkeleton', () => {
  it('annonce le chargement aux lecteurs d’écran', () => {
    const { container } = render(<StatCardsSkeleton />);

    expect(screen.getByText('Chargement des indicateurs…')).toBeInTheDocument();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });
});
