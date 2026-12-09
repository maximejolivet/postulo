import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ContactDetail } from './ContactDetail';
import type { Contact } from '../types';

vi.mock('../api', () => ({
  ApiError: class ApiError extends Error {},
  apiRequest: vi.fn(() =>
    Promise.resolve([{ id: '7', title: 'Dev PHP', company: 'Acme', stage: 'Entretien technique', sentOn: '2026-11-20', closed: false }]),
  ),
}));

const contact: Contact = {
  id: '3',
  displayName: 'Dupont Marie',
  lastName: 'Dupont',
  firstName: 'Marie',
  company: { id: '1', name: 'Acme', hasLogo: false, updatedAt: '2026-01-01T00:00:00+00:00' },
  jobTitle: 'Responsable recrutement',
  email: 'marie@example.test',
  phone: null,
  linkedinUrl: null,
  notes: 'Rencontrée au salon.',
};

describe('ContactDetail', () => {
  it('affiche les propriétés du contact et ses candidatures liées', async () => {
    render(
      <MemoryRouter>
        <ContactDetail contact={contact} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Dupont Marie' })).toBeInTheDocument();
    expect(screen.getAllByText('Responsable recrutement')).toHaveLength(2); // en-tête et propriété « Fonction »
    expect(screen.getByRole('link', { name: 'marie@example.test' })).toHaveAttribute('href', 'mailto:marie@example.test');
    expect(screen.getByText('Rencontrée au salon.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('link', { name: 'Dev PHP' })).toHaveAttribute('href', '/candidatures/7'));
    expect(screen.getByText('Candidatures liées (1)')).toBeInTheDocument();
  });
});
