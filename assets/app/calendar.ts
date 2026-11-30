/** Fonctions pures de l'agenda et des indicateurs (testées unitairement). */

/** Clé « AAAA-MM-JJ » d'une date, dans le fuseau local du navigateur. */
export function dayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Grille mensuelle de 6 semaines commençant le lundi, contenant le mois de `anchor`. */
export function buildMonthGrid(anchor: Date): Date[] {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
  return Array.from({ length: 42 }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index));
}

/** Jour d'un élément d'agenda : les entretiens portent un instant ISO, déjà converti dans le fuseau de l'utilisateur. */
export function entryDay(date: string | null): string | null {
  return date ? date.slice(0, 10) : null;
}

/** Taux affiché avec son dénominateur : « — » quand le dénominateur est nul (BR-55, BR-56). */
export function formatRate(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)} %`;
}
