import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import { LoginPage } from '../app/pages/LoginPage';
import { KanbanBoard } from '../app/features/KanbanBoard';
import { ResourceManager } from '../app/components/ResourceManager';
import { SettingsPage } from '../app/features/SettingsPage';
import type { BoardColumn, Stage } from '../app/types';

/**
 * Contrôle d'accessibilité automatisé (axe-core, WCAG 2.2 AA). Le contraste n'est pas évalué ici :
 * jsdom ne fait pas de rendu ; il est vérifié dans le navigateur.
 */
async function violationsOf(container: HTMLElement): Promise<string[]> {
  const result = await axe.run(container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
  });
  return result.violations.map((v) => `${v.id}: ${v.help}`);
}

const stages: Stage[] = [{ id: '1', label: 'À contacter', category: 'ouverte', position: 0, active: true, sentDateRequired: false, applicationCount: 0 }];
const columns: BoardColumn[] = [{ id: '1', label: 'À contacter', category: 'ouverte', applications: [] }];

describe('accessibilité (axe-core, WCAG 2.2 AA)', () => {
  it('page de connexion', async () => {
    const { container } = render(<LoginPage onLogin={vi.fn()} />);
    expect(await violationsOf(container)).toEqual([]);
  });

  it('Kanban vide', async () => {
    const { container } = render(
      <MemoryRouter>
        <KanbanBoard columns={columns} stages={stages} onRequestMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(await violationsOf(container)).toEqual([]);
  });

  it('gestion de ressource (formulaire ouvert côté liste)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ items: [], total: 0, page: 1, perPage: 100 }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    const { container, findByText } = render(
      <MemoryRouter><ResourceManager<{ id: string; name: string }>
        title="Entreprises"
        endpoint="/api/companies"
        itemLabel="Entreprise"
        emptyText="Vide"
        columns={[{ label: 'Nom', render: (item) => item.name }]}
        fields={[{ name: 'name', label: 'Nom', required: true }]}
      /></MemoryRouter>,
    );
    await findByText('Vide');
    expect(await violationsOf(container)).toEqual([]);
    vi.restoreAllMocks();
  });

  it('paramètres et suppression de compte', async () => {
    const user = { id: '1', email: 'a@example.test', displayName: 'Ada', timezone: 'Europe/Paris', theme: 'system' as const, highContrast: false, isAdmin: false };
    const { container } = render(<SettingsPage onAccountDeleted={vi.fn()} user={user} onPreferencesChanged={vi.fn()} />);
    expect(await violationsOf(container)).toEqual([]);
  });
});
