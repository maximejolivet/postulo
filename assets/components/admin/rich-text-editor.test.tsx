import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RichTextEditor } from './rich-text-editor';

describe('éditeur riche', () => {
  it('se nomme d’après son libellé visible et relie l’aide et l’erreur', async () => {
    render(<RichTextEditor label="Description de l’annonce" hint="Collez le texte depuis le site." error="Texte trop long." value="" onChange={vi.fn()} />);

    const zone = await screen.findByRole('textbox', { name: 'Description de l’annonce' });
    await waitFor(() => expect(zone).toHaveAttribute('aria-invalid', 'true'));
    const description = zone.getAttribute('aria-describedby') ?? '';
    expect(description.split(' ').map((id) => document.getElementById(id)?.textContent)).toEqual(['Collez le texte depuis le site.', 'Texte trop long.']);
    expect(screen.getByRole('alert')).toHaveTextContent('Texte trop long.');
  });

  it('expose la barre de mise en forme avec des boutons à état annoncé', async () => {
    render(<RichTextEditor label="Description" value="" onChange={vi.fn()} />);
    const gras = await screen.findByRole('button', { name: 'Gras' });
    expect(gras).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('toolbar', { name: 'Mise en forme' })).toBeInTheDocument();
  });
});
