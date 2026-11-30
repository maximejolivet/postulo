import { describe, expect, it } from 'vitest';
import { categoryLabel, closesApplication, label } from './referential';

describe('référentiels', () => {
  it('seules les étapes gagnées et perdues clôturent une candidature (BR-19)', () => {
    expect(closesApplication('gagnée')).toBe(true);
    expect(closesApplication('perdue')).toBe(true);
    expect(closesApplication('ouverte')).toBe(false);
    expect(closesApplication('suspendue')).toBe(false);
  });

  it('libellés de catégorie en texte, sans recours à la couleur seule', () => {
    expect(categoryLabel('suspendue')).toBe('En pause');
    expect(categoryLabel('perdue')).toBe('Perdue');
  });

  it('met en majuscule la première lettre sans modifier la valeur stockée', () => {
    expect(label('haute')).toBe('Haute');
    expect(label(null)).toBe('—');
  });
});
