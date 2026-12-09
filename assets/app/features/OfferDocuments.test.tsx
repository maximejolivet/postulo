import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocumentItem, JobOffer } from '../types';
import { OfferDocuments } from './OfferDocuments';

const apiRequest = vi.fn();
vi.mock('../api', () => ({ apiRequest: (...args: unknown[]) => apiRequest(...args), ApiError: class extends Error {} }));

const offer: JobOffer = {
  id: '7',
  title: 'Développeur PHP',
  company: { id: '1', name: 'Acme', hasLogo: false, updatedAt: '2026-01-01T00:00:00+00:00' },
  sourceUrl: null,
  description: null,
  location: null,
  contractType: null,
  announcedSalaryMin: null,
  announcedSalaryMax: null,
  currency: 'EUR',
  publishedOn: null,
};

const doc: DocumentItem = {
  id: '42',
  type: 'offre',
  label: 'Annonce PDF',
  originalName: 'annonce.pdf',
  sizeBytes: 2048,
  mimeType: 'application/pdf',
  uploadedAt: '2026-12-01T10:00:00+00:00',
  application: null,
  jobOffer: { id: '7', title: 'Développeur PHP' },
};

describe('OfferDocuments', () => {
  beforeEach(() => apiRequest.mockReset());

  it('liste les documents rattachés à l’offre et propose de les télécharger', async () => {
    apiRequest.mockResolvedValue([doc]);
    render(<OfferDocuments offer={offer} />);

    expect(await screen.findByText('Annonce PDF')).toBeInTheDocument();
    expect(apiRequest).toHaveBeenCalledWith('/api/documents?jobOfferId=7');
    expect(screen.getByRole('link', { name: 'Télécharger Annonce PDF' })).toHaveAttribute('href', '/api/documents/42/download');
  });

  it('affiche un état vide quand l’offre n’a aucun document', async () => {
    apiRequest.mockResolvedValue([]);
    render(<OfferDocuments offer={offer} />);

    await waitFor(() => expect(screen.getByText('Aucun document rattaché à cette offre.')).toBeInTheDocument());
  });
});
