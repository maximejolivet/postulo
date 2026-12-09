import { describe, expect, it } from 'vitest';
import { encodeFilters, NO_FILTERS } from './ApplicationsPage';

/** Le serveur n'accepte que lettres, chiffres, = & . % - (voir SavedFilterController). */
const SERVER_PATTERN = /^\??[\w=&.%-]*$/;

describe('encodeFilters', () => {
  it('produit une chaîne acceptée par l’API, même avec apostrophes et parenthèses', () => {
    const query = encodeFilters("l'Oréal (Paris) !", { ...NO_FILTERS, origin: 'spontanée' }, true);

    expect(query).toMatch(SERVER_PATTERN);
    expect(query).toContain('archived=1');
    expect(query).toContain('origin=spontan%C3%A9e');
  });

  it('omet les critères vides et encode le filtre « à relancer »', () => {
    expect(encodeFilters('', NO_FILTERS, false)).toBe('');
    expect(encodeFilters('', { ...NO_FILTERS, followUpOnly: true }, false)).toBe('relance=1');
  });

  it('se relit à l’identique avec URLSearchParams', () => {
    const query = encodeFilters('Dev Symfony', { ...NO_FILTERS, priority: 'haute' }, false);
    const params = new URLSearchParams(query);

    expect(params.get('q')).toBe('Dev Symfony');
    expect(params.get('priority')).toBe('haute');
  });
});
