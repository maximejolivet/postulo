import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import { AppShell } from './app-shell';

function renderShell(isAdmin: boolean) {
  return render(
    <MemoryRouter initialEntries={['/candidatures']}>
      <AppShell onLogout={vi.fn()} userName="Ada Lovelace" isAdmin={isAdmin} theme="system" onThemeChange={vi.fn()} highContrast={false} onContrastChange={vi.fn()} />
    </MemoryRouter>,
  );
}

describe('AppShell', () => {
  afterEach(() => window.localStorage.clear());

  it('n’affiche le lien Administration qu’aux administrateurs', () => {
    renderShell(false);
    expect(screen.queryByRole('link', { name: 'Administration' })).not.toBeInTheDocument();
  });

  it('affiche le lien Administration pour un administrateur', () => {
    renderShell(true);
    expect(screen.getByRole('link', { name: 'Administration' })).toHaveAttribute('href', '/admin');
  });

  it('replie la barre latérale et garde le choix', async () => {
    renderShell(false);
    const toggle = screen.getByRole('button', { name: 'Réduire la barre latérale' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(toggle);

    expect(screen.getByRole('button', { name: 'Afficher la barre latérale' })).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('postulo.sidebar.collapsed')).toBe('1');
  });

  it('respecte les règles d’accessibilité (axe, WCAG 2.2 AA)', async () => {
    const { container } = renderShell(true);
    const result = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag22aa'] },
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});
