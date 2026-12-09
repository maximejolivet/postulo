import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BreakdownCard } from './breakdown-card';

describe('BreakdownCard', () => {
  it('affiche chaque groupe avec son dénominateur et son taux', () => {
    render(
      <BreakdownCard
        title="Taux de réponse par canal"
        description="Candidatures envoyées sur la période."
        rows={[
          { key: 'LinkedIn', sent: 4, responded: 1, responseRate: 0.25 },
          { key: 'email', sent: 2, responded: 0, responseRate: 0 },
        ]}
      />,
    );

    expect(screen.getByText('Taux de réponse par canal')).toBeInTheDocument();
    expect(screen.getByText('LinkedIn')).toBeInTheDocument();
    expect(screen.getByText('1 sur 4 envoi(s) ·', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('25 %')).toBeInTheDocument();
    expect(screen.getByText('0 %')).toBeInTheDocument();
  });

  it('affiche « — » pour un taux sans dénominateur, jamais 0 %', () => {
    render(<BreakdownCard title="T" description="D" rows={[{ key: 'autre', sent: 0, responded: 0, responseRate: null }]} />);

    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('0 %')).not.toBeInTheDocument();
  });

  it('affiche un message quand aucune candidature n’a été envoyée', () => {
    render(<BreakdownCard title="T" description="D" rows={[]} />);

    expect(screen.getByText('Aucune candidature envoyée sur la période.')).toBeInTheDocument();
  });
});
