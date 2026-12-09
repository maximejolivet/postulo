import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { CompanyName } from './CompanyName';

const renderInRouter = (node: React.ReactNode) => render(<MemoryRouter>{node}</MemoryRouter>);

describe('CompanyName', () => {
  it('affiche le logo importé avant le nom', () => {
    const { container } = renderInRouter(<CompanyName company={{ id: '3', name: 'Acme', hasLogo: true, updatedAt: '2026-01-01T00:00:00+00:00' }} />);
    expect(container.querySelector('img')).toHaveAttribute('src', '/api/companies/3/logo?v=2026-01-01T00%3A00%3A00%2B00%3A00');
    expect(container.textContent).toBe('Acme');
  });

  it('affiche les initiales quand il n’y a pas de logo', () => {
    const { container } = renderInRouter(<CompanyName company={{ id: '3', name: 'Acme', hasLogo: false, updatedAt: '2026-01-01T00:00:00+00:00' }} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('ACAcme');
  });

  it('renvoie vers la fiche entreprise quand link est demandé', () => {
    const { getByRole } = renderInRouter(<CompanyName company={{ id: '3', name: 'Acme', hasLogo: false, updatedAt: '2026-01-01T00:00:00+00:00' }} link />);
    expect(getByRole('link', { name: 'Acme' })).toHaveAttribute('href', '/entreprises?id=3');
  });
});
