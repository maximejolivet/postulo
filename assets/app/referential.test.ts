import { describe, expect, it } from 'vitest';
import { applicationStatusLabel } from './referential';

const base = { archived: false, closed: false, closingReason: null, stage: { category: 'ouverte' } };

describe('applicationStatusLabel', () => {
  it('donne le même libellé partout : archivée, clôturée avec son motif, sinon la catégorie', () => {
    expect(applicationStatusLabel({ ...base, archived: true })).toBe('Archivée');
    expect(applicationStatusLabel({ ...base, closed: true, closingReason: 'refus' })).toBe('Clôturée : Refus');
    expect(applicationStatusLabel(base)).toBe('Ouverte');
  });
});
