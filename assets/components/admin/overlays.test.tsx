import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import frFR from '@astryxdesign/core/locales/fr-FR.generated.js';
import { AppShell } from './app-shell';
import { SidePanel } from './side-panel';

/** Même fournisseur qu'en production : les libellés intégrés d'Astryx (Fermer) sont en français. */
function Fr({ children }: { children: React.ReactNode }) {
  return (
    <InternationalizationProvider locale="fr-FR" messages={{ 'fr-FR': frFR }}>
      {children}
    </InternationalizationProvider>
  );
}

describe('panneau « Voir » (Astryx Dialog)', () => {
  it('se nomme d’après son titre, se ferme avec Échap et par le bouton de fermeture', async () => {
    const onClose = vi.fn();
    render(
      <Fr>
        <SidePanel open onClose={onClose} title="Candidature Acme" description="Développeur">
          <p>Contenu</p>
        </SidePanel>
      </Fr>,
    );

    expect(screen.getByRole('dialog', { name: 'Candidature Acme' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Candidature Acme' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: /fermer/i }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('menu du compte (Astryx DropdownMenu)', () => {
  function renderShell(onLogout = vi.fn()) {
    render(
      <Fr>
        <MemoryRouter initialEntries={['/candidatures']}>
          <AppShell onLogout={onLogout} userName="Ada Lovelace" isAdmin={false} />
        </MemoryRouter>
      </Fr>,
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

  it('se ferme avec Échap', async () => {
    renderShell();
    screen.getByRole('button', { name: 'Menu du compte de Ada Lovelace' }).focus();
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('menuitem', { name: /Paramètres/ });

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menuitem', { name: /Paramètres/ })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Menu du compte de Ada Lovelace' })).toHaveFocus();
  });
});

describe('navigation mobile (Astryx Dialog)', () => {
  it('s’ouvre depuis son bouton et se ferme avec Échap', async () => {
    render(
      <Fr>
        <MemoryRouter>
          <AppShell onLogout={vi.fn()} userName="Ada Lovelace" isAdmin={false} />
        </MemoryRouter>
      </Fr>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir la navigation' }));
    expect(await screen.findByRole('dialog', { name: 'Postulo' })).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Postulo' })).not.toBeInTheDocument());
  });
});
