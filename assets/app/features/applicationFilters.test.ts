import { describe, expect, it } from 'vitest';
import { matchesFilters, NO_FILTERS } from './ApplicationsPage';
import type { ApplicationSummary } from '../types';

/** Candidature minimale : seuls les champs lus par les filtres comptent. */
function app(overrides: Partial<{ id: string; stageId: string; priority: string; origin: string; closed: boolean; archived: boolean; needsFollowUp: boolean }> = {}) {
  return {
    id: overrides.id ?? '1',
    stage: { id: overrides.stageId ?? 'envoyee', label: 'Candidature envoyée', category: 'ouverte' },
    priority: overrides.priority ?? 'normale',
    origin: overrides.origin ?? 'offre',
    closed: overrides.closed ?? false,
    archived: overrides.archived ?? false,
    needsFollowUp: overrides.needsFollowUp ?? false,
  } as unknown as ApplicationSummary;
}

describe('filtres de candidatures', () => {
  it('sans filtre, toute candidature passe', () => {
    expect(matchesFilters(app({ closed: true, archived: true }), NO_FILTERS)).toBe(true);
  });

  it('filtre l’étape, la priorité et le type', () => {
    const filters = { ...NO_FILTERS, stage: 'entretien', priority: 'haute', origin: 'cooptation' };
    expect(matchesFilters(app({ stageId: 'entretien', priority: 'haute', origin: 'cooptation' }), filters)).toBe(true);
    expect(matchesFilters(app({ stageId: 'envoyee', priority: 'haute', origin: 'cooptation' }), filters)).toBe(false);
    expect(matchesFilters(app({ stageId: 'entretien', priority: 'basse', origin: 'cooptation' }), filters)).toBe(false);
  });

  it('« ouverte » exclut clôturées et archivées ; « clôturée » exclut archivées', () => {
    expect(matchesFilters(app({ closed: true }), { ...NO_FILTERS, status: 'ouverte' })).toBe(false);
    expect(matchesFilters(app(), { ...NO_FILTERS, status: 'ouverte' })).toBe(true);
    expect(matchesFilters(app({ closed: true, archived: true }), { ...NO_FILTERS, status: 'ouverte' })).toBe(false);
    expect(matchesFilters(app({ closed: true }), { ...NO_FILTERS, status: 'clôturée' })).toBe(true);
    expect(matchesFilters(app({ closed: true, archived: true }), { ...NO_FILTERS, status: 'clôturée' })).toBe(false);
  });

  it('« à relancer seulement » ne garde que les candidatures à relancer', () => {
    const filters = { ...NO_FILTERS, followUpOnly: true };
    expect(matchesFilters(app({ needsFollowUp: true }), filters)).toBe(true);
    expect(matchesFilters(app({ needsFollowUp: false }), filters)).toBe(false);
  });
});
