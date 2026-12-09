/** Périodes proposées par le tableau de bord (indicateurs et courbe des envois). */
export const DASHBOARD_PERIODS = [
  { days: 7, label: '7 jours' },
  { days: 30, label: '30 jours' },
  { days: 90, label: '3 mois' },
] as const;

export type PeriodDays = (typeof DASHBOARD_PERIODS)[number]['days'];

/** Jour civil local au format AAAA-MM-JJ. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Période de `days` jours se terminant aujourd'hui (incluse). */
export function periodBounds(days: number, now: Date = new Date()): { from: string; to: string } {
  return { from: dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1))), to: dayKey(now) };
}

/** Période de `days` jours commençant aujourd'hui (incluse), pour les prochaines échéances. */
export function upcomingBounds(days: number, now: Date = new Date()): { from: string; to: string } {
  return { from: dayKey(now), to: dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days - 1)) };
}
