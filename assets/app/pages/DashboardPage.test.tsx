import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from './DashboardPage';

describe('DashboardPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('affiche « — » pour un taux à dénominateur nul, avec le dénominateur visible', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          period: { from: '2026-09-01', to: '2026-11-30' },
          activeApplications: 3,
          sent: { count: 0, responded: 0, responseRate: null, withInterview: 0, interviewRate: null },
          upcomingInterviews: 1,
          followUps: { due: 2, overdue: 1 },
          proposals: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<DashboardPage displayName="Ada" />);

    expect(await screen.findByText('Taux de réponse')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('0 réponse(s) sur 0 envoi(s)')).toBeInTheDocument();
    expect(screen.getByText('dont 1 en retard')).toBeInTheDocument();
  });
});
