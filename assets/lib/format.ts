/** Taux affiché avec son dénominateur : « — » quand le dénominateur est nul (BR-55, BR-56). */
export function formatRate(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)} %`;
}
