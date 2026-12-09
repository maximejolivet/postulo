import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CompanyLogo, initialsOf } from './company-logo';

describe('CompanyLogo', () => {
  it('calcule les initiales du nom', () => {
    expect(initialsOf('Atelier Lumen SAS')).toBe('AL');
    expect(initialsOf('Acme')).toBe('AC');
    expect(initialsOf('  ')).toBe('?');
  });

  it('affiche les initiales sans logo importé', () => {
    const { container } = render(<CompanyLogo name="Acme Corp" />);
    expect(container.textContent).toBe('AC');
    expect(container.querySelector('img')).toBeNull();
  });

  it('affiche le logo importé quand il existe', () => {
    const { container } = render(<CompanyLogo name="Acme" src="/api/companies/1/logo?v=x" />);
    expect(container.querySelector('img')).toHaveAttribute('src', '/api/companies/1/logo?v=x');
  });
});
