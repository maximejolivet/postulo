/** Référentiels métier en français (valeurs stockées telles quelles par l'API). */
import type { BadgeVariant } from '@/components/ui/surfaces';

export const COMPANY_TYPES = ['ESN', 'Agence', 'Éditeur', 'Client final', 'Cabinet', 'Autre'] as const;
export const ORIGINS = ['offre', 'spontanée', 'cooptation', 'approche recruteur', 'autre'] as const;
export const CHANNELS = ['LinkedIn', 'email', 'site carrière', 'téléphone', 'autre'] as const;
export const RECRUITMENT_MODES = ['sur profil', 'sur mission', 'direct', 'inconnu'] as const;
export const PRIORITIES = ['basse', 'normale', 'haute'] as const;
export const CLOSING_REASONS = ['refus entreprise', 'abandon candidat', 'offre retirée', 'ghosting', 'embauche', 'autre'] as const;
export const CONTRACT_TYPES = ['CDI', 'CDD', 'freelance', 'portage', 'alternance', 'stage', 'autre'] as const;
export const ACTIVITY_TYPES = ['appel', 'email', 'message LinkedIn', 'note', 'autre'] as const;

/** Libellé d'affichage : première lettre en majuscule (valeurs stockées inchangées). */
export function label(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Couleurs des étiquettes (Badge) : une famille de couleurs = un champ. Toujours doublées d'un libellé,
 * jamais la couleur seule. Chaque valeur d'un champ garde la même couleur partout (liste, Kanban, fiche).
 */
export type TagTone = BadgeVariant;

/** Étape : couleur de sa catégorie (en cours, gagnée, perdue, en pause). */
export function stageTag(category: string): TagTone {
  return categoryTone(category);
}

/** Statut : ouverte en sarcelle ; clôturée ou archivée en neutre (elles ne demandent pas d'attention). */
export function statusTag(closed: boolean, archived: boolean): TagTone {
  return closed || archived ? 'neutral' : 'accent';
}

const PRIORITY_TAG: Record<string, TagTone> = { haute: 'red', normale: 'yellow', basse: 'neutral' };
/** Priorité : rouge pour la haute, jaune pour la normale, neutre pour la basse. */
export function priorityTag(priority: string): TagTone {
  return PRIORITY_TAG[priority] ?? 'neutral';
}

const ORIGIN_TAG: Record<string, TagTone> = { offre: 'cyan', spontanée: 'orange', cooptation: 'teal', 'approche recruteur': 'purple', autre: 'neutral' };
/** Type (origine de la candidature) : une couleur par origine. */
export function originTag(origin: string): TagTone {
  return ORIGIN_TAG[origin] ?? 'neutral';
}

const CONTRACT_TAG: Record<string, TagTone> = { CDI: 'blue', CDD: 'orange', freelance: 'purple', portage: 'yellow', alternance: 'teal', stage: 'pink', autre: 'neutral' };
/** Type de contrat. */
export function contractTag(contract: string | null | undefined): TagTone {
  return (contract && CONTRACT_TAG[contract]) || 'neutral';
}

const COMPANY_TYPE_TAG: Record<string, TagTone> = { ESN: 'blue', Agence: 'teal', Éditeur: 'purple', 'Client final': 'orange', Cabinet: 'pink', Autre: 'neutral' };
/** Type d'entreprise. */
export function companyTypeTag(type: string): TagTone {
  return COMPANY_TYPE_TAG[type] ?? 'neutral';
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
export function categoryTone(category: string): 'progress' | 'won' | 'lost' | 'paused' {
  switch (category) {
    case 'gagnée':
      return 'won';
    case 'perdue':
      return 'lost';
    case 'suspendue':
      return 'paused';
    default:
      return 'progress';
  }
}

/** Libellé de statut unique (tableau, cartes, fiche) : archivée, clôturée avec son motif, ou catégorie de l'étape. */
export function applicationStatusLabel(application: { archived: boolean; closed: boolean; closingReason: string | null; stage: { category: string } }): string {
  if (application.archived) {
    return 'Archivée';
  }
  if (application.closed) {
    return `Clôturée : ${label(application.closingReason)}`;
  }
  return categoryLabel(application.stage.category);
}
