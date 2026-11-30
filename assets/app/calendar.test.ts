import { describe, expect, it } from 'vitest';
import { buildMonthGrid, dayKey, entryDay, formatRate } from './calendar';

describe('agenda et indicateurs', () => {
  it('grille mensuelle de 42 jours commençant un lundi, couvrant le mois', () => {
    const grid = buildMonthGrid(new Date(2026, 10, 15)); // novembre 2026
    expect(grid).toHaveLength(42);
    expect(grid[0]?.getDay()).toBe(1);
    expect(dayKey(grid[0] as Date)).toBe('2026-10-26');
    expect(grid.some((day) => dayKey(day) === '2026-11-30')).toBe(true);
  });

  it('extrait le jour d’un instant ISO déjà dans le fuseau de l’utilisateur', () => {
    expect(entryDay('2026-12-10T09:00:00+01:00')).toBe('2026-12-10');
    expect(entryDay('2026-12-10')).toBe('2026-12-10');
    expect(entryDay(null)).toBeNull();
  });

  it('affiche « — » pour un dénominateur nul, jamais 0 %', () => {
    expect(formatRate(null)).toBe('—');
    expect(formatRate(0)).toBe('0 %');
    expect(formatRate(0.5)).toBe('50 %');
  });
});
