import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from './app-shell';
import { SidePanel } from './side-panel';

describe('panneau « Voir » (Drawer)', () => {
  it('se nomme d’après son titre, prend le focus, se ferme avec Échap et par le bouton de fermeture', async () => {
    const onClose = vi.fn();
    render(
      <SidePanel open onClose={onClose} title="Candidature Acme" description="Développeur">
        <p>Contenu</p>
      </SidePanel>,
    );

    const panel = screen.getByRole('dialog', { name: 'Candidature Acme' });
    expect(panel).toBeInTheDocument();
    expect(panel.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Fermer le panneau' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('menu du compte (DropdownMenu)', () => {
  function renderShell(onLogout = vi.fn(), onThemeChange = vi.fn()) {
    render(
      <MemoryRouter initialEntries={['/candidatures']}>
        <AppShell onLogout={onLogout} userName="Ada Lovelace" isAdmin={false} theme="system" onThemeChange={onThemeChange} highContrast={false} onContrastChange={vi.fn()} />
      </MemoryRouter>,
    );
    return onLogout;
  }

  it('s’ouvre au clavier, propose les entrées et se déconnecte', async () => {
    const onLogout = renderShell();

    const trigger = screen.getByRole('button', { name: 'Menu du compte de Ada Lovelace' });
    trigger.focus();
    await userEvent.keyboard('{Enter}');

    const paramètres = await screen.findByRole('menuitem', { name: /Paramètres/ });
    expect(screen.queryByRole('menuitem', { name: /Administration/ })).not.toBeInTheDocument();

    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(paramètres).toBeInTheDocument());
    await userEvent.click(screen.getByRole('menuitem', { name: /Se déconnecter/ }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('propose le thème clair, sombre ou celui du système', async () => {
    const onThemeChange = vi.fn();
    renderShell(vi.fn(), onThemeChange);

    await userEvent.click(screen.getByRole('button', { name: /Thème : Suivre le système/ }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Sombre/ }));
    expect(onThemeChange).toHaveBeenCalledWith('dark');
  });

  it('se ferme avec Échap et rend le focus au déclencheur', async () => {
    renderShell();
    screen.getByRole('button', { name: 'Menu du compte de Ada Lovelace' }).focus();
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('menuitem', { name: /Paramètres/ });

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menuitem', { name: /Paramètres/ })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Menu du compte de Ada Lovelace' })).toHaveFocus();
  });
});

describe('navigation mobile (Drawer)', () => {
  it('s’ouvre depuis son bouton et se ferme avec Échap', async () => {
    render(
      <MemoryRouter>
        <AppShell onLogout={vi.fn()} userName="Ada Lovelace" isAdmin={false} theme="system" onThemeChange={vi.fn()} highContrast={false} onContrastChange={vi.fn()} />
      </MemoryRouter>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir la navigation' }));
    expect(await screen.findByRole('dialog', { name: 'Navigation' })).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Navigation' })).not.toBeInTheDocument());
  });
});
