import { describe, expect, it } from 'vitest';
import { compareSortValues, nextSort, sortRows, sortRowsBy, toggleSort } from './table';

describe('tri des tableaux', () => {
  it('alterne croissant, décroissant, puis croissant sur une même colonne', () => {
    const first = nextSort(null, 'title');
    expect(first).toEqual({ key: 'title', direction: 'ascending' });
    const second = nextSort(first, 'title');
    expect(second.direction).toBe('descending');
    expect(nextSort(second, 'title').direction).toBe('ascending');
  });

  it('change de colonne en repartant du croissant', () => {
    expect(nextSort({ key: 'title', direction: 'descending' }, 'company')).toEqual({ key: 'company', direction: 'ascending' });
  });

  it('trie le texte en français, sans tenir compte de la casse ni des accents', () => {
    const rows = [{ t: 'Éditeur' }, { t: 'banque' }, { t: 'Agence' }];
    expect(sortRows(rows, { key: 't', direction: 'ascending' }, (r) => r.t).map((r) => r.t)).toEqual(['Agence', 'banque', 'Éditeur']);
  });

  it('place les valeurs vides en fin de liste, dans les deux sens', () => {
    const rows = [{ v: null }, { v: 2 }, { v: 1 }];
    const valueOf = (r: { v: number | null }) => r.v;
    expect(sortRows(rows, { key: 'v', direction: 'ascending' }, valueOf).map((r) => r.v)).toEqual([1, 2, null]);
    expect(sortRows(rows, { key: 'v', direction: 'descending' }, valueOf).map((r) => r.v)).toEqual([2, 1, null]);
  });

  it('sans tri, garde l’ordre d’origine et ne modifie pas le tableau', () => {
    const rows = [{ v: 3 }, { v: 1 }];
    expect(sortRows(rows, null, (r) => r.v)).toBe(rows);
  });

  it('compare les nombres par valeur, pas comme du texte', () => {
    expect(compareSortValues(10, 9, 'ascending')).toBeGreaterThan(0);
  });

  it('ajoute une colonne en critère secondaire avec Maj, puis bascule son sens et la retire', () => {
    const start = [{ key: 'sent', direction: 'descending' as const }];
    const added = toggleSort(start, 'priority', true);
    expect(added).toEqual([{ key: 'sent', direction: 'descending' }, { key: 'priority', direction: 'ascending' }]);
    const flipped = toggleSort(added, 'priority', true);
    expect(flipped[1]).toEqual({ key: 'priority', direction: 'descending' });
    expect(toggleSort(flipped, 'priority', true)).toEqual(start);
  });

  it('un clic simple remplace le tri multiple par la colonne cliquée', () => {
    const multi = [{ key: 'sent', direction: 'descending' as const }, { key: 'priority', direction: 'ascending' as const }];
    expect(toggleSort(multi, 'company', false)).toEqual([{ key: 'company', direction: 'ascending' }]);
  });

  it('trie sur plusieurs critères : le second départage les égalités du premier', () => {
    const rows = [
      { sent: '2026-01-02', priority: 1 },
      { sent: '2026-01-03', priority: 0 },
      { sent: '2026-01-02', priority: 2 },
    ];
    const sorts = [
      { key: 'sent', direction: 'descending' as const },
      { key: 'priority', direction: 'descending' as const },
    ];
    const valueOf = (r: { sent: string; priority: number }, key: string) => (key === 'sent' ? r.sent : r.priority);
    expect(sortRowsBy(rows, sorts, valueOf)).toEqual([
      { sent: '2026-01-03', priority: 0 },
      { sent: '2026-01-02', priority: 2 },
      { sent: '2026-01-02', priority: 1 },
    ]);
  });
});
