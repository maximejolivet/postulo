import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from './DashboardPage';

const agenda = {
  period: { from: '2026-12-09', to: '2026-12-15' },
  overdue: [{ kind: 'task', id: '7', title: 'Relancer le recruteur', date: '2026-12-01', overdue: true, application: { id: '42', title: 'Dev Symfony' } }],
  items: [],
};

describe('DashboardPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('affiche « — » pour un taux à dénominateur nul, avec le dénominateur visible', async () => {
    const dashboard = {
      period: { from: '2026-09-01', to: '2026-11-30' },
      activeApplications: 3,
      sent: { count: 0, responded: 0, responseRate: null, withInterview: 0, interviewRate: null },
      upcomingInterviews: 1,
      followUps: { due: 2, overdue: 1 },
      proposals: { live: 0 },
      byChannel: [],
      byOrigin: [],
      actions: { interviewsWithoutReport: { count: 0, items: [] }, dormant: { count: 0, afterDays: 14, items: [] } },
    };
    // Une réponse distincte par URL : chaque appel lit son propre corps.
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      let body: unknown = { items: [], total: 0, page: 1, perPage: 8 };
      if (url.startsWith('/api/dashboard/series')) body = { items: [] };
      else if (url.startsWith('/api/dashboard')) body = dashboard;
      else if (url.startsWith('/api/agenda')) body = agenda;
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });

    render(<MemoryRouter><DashboardPage displayName="Ada" /></MemoryRouter>);

    expect(await screen.findByText('Taux de réponse')).toBeInTheDocument();
    // Taux de réponse et taux d'entretien sont tous deux à « — » (dénominateur nul).
    expect(screen.getAllByText('—')).toHaveLength(2);
    expect(screen.getByText('0 réponse(s) sur 0 envoi(s)')).toBeInTheDocument();
    expect(screen.getByText('Échues aujourd’hui ou avant')).toBeInTheDocument();

    // Les indicateurs suivent la période par défaut (90 jours) ; « À traiter » est affiché.
    const dashboardCall = fetchSpy.mock.calls.map(([input]) => String(input)).find((url) => url.startsWith('/api/dashboard?'));
    expect(dashboardCall).toMatch(/^\/api\/dashboard\?from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}$/);
    expect(await screen.findByText('Relancer le recruteur')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dev Symfony' })).toHaveAttribute('href', '/candidatures/42');
  });

  it('place « Envois par jour » après le tableau des candidatures récentes', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      let body: unknown = { items: [], total: 0, page: 1, perPage: 8 };
      if (url.startsWith('/api/dashboard/series')) body = { items: [] };
      else if (url.startsWith('/api/dashboard')) body = { period: { from: '', to: '' }, activeApplications: 0, sent: { count: 0, responded: 0, responseRate: null, withInterview: 0, interviewRate: null }, upcomingInterviews: 0, followUps: { due: 0, overdue: 0 }, proposals: { live: 0 }, byChannel: [], byOrigin: [], actions: { interviewsWithoutReport: { count: 0, items: [] }, dormant: { count: 0, afterDays: 14, items: [] } } };
      else if (url.startsWith('/api/agenda')) body = agenda;
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });

    const { container } = render(<MemoryRouter><DashboardPage displayName="Ada" /></MemoryRouter>);
    await screen.findByText('Envois par jour');

    const chartHeading = screen.getByText('Envois par jour');
    const recentHeading = screen.getByText('Candidatures récentes');
    expect(recentHeading.compareDocumentPosition(chartHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector('[role="group"][aria-label="Période des indicateurs et de la courbe"]')).not.toBeNull();
  });
});
