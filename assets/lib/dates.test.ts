import { describe, expect, it } from 'vitest';
import { formatDate, formatDateShort, formatDateTime } from './dates';

describe('dates en français', () => {
  it('affiche une date sans heure sans glissement de jour', () => {
    expect(formatDate('2026-10-22')).toBe('22/10/2026');
    expect(formatDateShort('2026-10-22')).toBe('22/10');
  });

  it('affiche un instant à l’heure de Paris', () => {
    expect(formatDateTime('2026-10-22T07:00:00Z')).toBe('22/10/2026 à 09:00');
  });

  it('affiche un tiret pour une valeur absente', () => {
    expect(formatDate(null)).toBe('—');
  });
});
