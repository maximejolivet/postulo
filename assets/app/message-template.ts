/** Variables reconnues dans un modèle de message (UC-24). Toute autre écriture `{...}` reste telle quelle. */
export const TEMPLATE_VARIABLES = ['entreprise', 'poste', 'interlocuteur'] as const;
export type TemplateVariable = (typeof TEMPLATE_VARIABLES)[number];

export interface FilledTemplate {
  text: string;
  /** Variables reconnues sans valeur : à compléter avant copie. */
  missing: TemplateVariable[];
}

/**
 * Remplace les variables par leurs valeurs. Une variable sans valeur n'est pas remplacée par une chaîne vide :
 * elle reste visible dans le texte et figure dans `missing`, pour que l'utilisateur la voie avant de copier.
 */
export function fillTemplate(body: string, values: Partial<Record<TemplateVariable, string | null | undefined>>): FilledTemplate {
  const missing = new Set<TemplateVariable>();
  const text = body.replace(/\{(\w+)\}/g, (match, name: string) => {
    if (!(TEMPLATE_VARIABLES as readonly string[]).includes(name)) {
      return match;
    }
    const variable = name as TemplateVariable;
    const value = values[variable]?.trim();
    if (!value) {
      missing.add(variable);
      return match;
    }
    return value;
  });

  return { text, missing: [...missing] };
}
