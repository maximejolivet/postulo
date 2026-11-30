/** Référentiels métier en français (valeurs stockées telles quelles par l'API). */

export const COMPANY_TYPES = ['ESN', 'agence', 'éditeur', 'client final', 'cabinet', 'autre'] as const;
export const ORIGINS = ['offre', 'spontanée', 'cooptation', 'approche recruteur', 'autre'] as const;
export const CHANNELS = ['LinkedIn', 'email', 'site carrière', 'téléphone', 'autre'] as const;
export const RECRUITMENT_MODES = ['sur profil', 'sur mission', 'direct', 'inconnu'] as const;
export const PRIORITIES = ['basse', 'normale', 'haute'] as const;
export const CLOSING_REASONS = ['refus entreprise', 'abandon candidat', 'offre retirée', 'embauche', 'autre'] as const;
export const CONTRACT_TYPES = ['CDI', 'CDD', 'freelance', 'alternance', 'stage', 'autre'] as const;
export const ACTIVITY_TYPES = ['appel', 'email', 'message LinkedIn', 'note', 'autre'] as const;

/** Libellé d'affichage : première lettre en majuscule (valeurs stockées inchangées). */
export function label(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Étape de clôture : exige un motif (BR-19). */
export function closesApplication(category: string): boolean {
  return category === 'gagnée' || category === 'perdue';
}

/** Libellé lisible d'une catégorie d'étape, avec texte (pas seulement une couleur). */
export function categoryLabel(category: string): string {
  switch (category) {
    case 'gagnée':
      return 'Gagnée';
    case 'perdue':
      return 'Perdue';
    case 'suspendue':
      return 'En pause';
    default:
      return 'Ouverte';
  }
}

/** Teinte de catégorie d'étape (onglets de classeur). Toujours doublée d'un libellé. */
export function categoryTone(category: string): 'teal' | 'ochre' | 'olive' | 'plum' {
  switch (category) {
    case 'gagnée':
      return 'olive';
    case 'perdue':
      return 'plum';
    case 'suspendue':
      return 'ochre';
    default:
      return 'teal';
  }
}
