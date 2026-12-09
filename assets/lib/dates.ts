const PARIS = 'Europe/Paris';
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_FORMAT: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };

/** Date sans heure (« 2026-10-22 ») : construite en local pour ne pas glisser d'un jour selon le fuseau. */
function toDate(value: string): Date {
  const match = DATE_ONLY.exec(value);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : new Date(value);
}

/** Date seule, format JJ/MM/AAAA. Un instant ISO est affiché à Europe/Paris. */
export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const date = toDate(value);
  return DATE_ONLY.test(value)
    ? date.toLocaleDateString('fr-FR', DATE_FORMAT)
    : date.toLocaleDateString('fr-FR', { ...DATE_FORMAT, timeZone: PARIS });
}

/** Instant au format « JJ/MM/AAAA à HH:MM », à l'heure de Paris. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: PARIS });
  return `${date.toLocaleDateString('fr-FR', { ...DATE_FORMAT, timeZone: PARIS })} à ${time}`;
}

/** Jour et mois pour les axes de graphiques, ex. « 22/10 ». */
export function formatDateShort(value: string): string {
  return toDate(value).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
}
