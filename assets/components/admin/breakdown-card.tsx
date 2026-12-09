import { Card } from '@/components/ui/surfaces';
import { Heading, Text } from '@/components/ui/typography';
import { label } from '@/app/referential';
import type { BreakdownRow } from '@/app/types';
import { formatRate } from '@/lib/format';

export interface BreakdownCardProps {
  title: string;
  description: string;
  rows: BreakdownRow[];
}

/**
 * Taux de réponse par canal ou par origine (BR-68). Chaque ligne affiche son dénominateur ;
 * la barre est décorative, l'information est dans le texte.
 */
export function BreakdownCard({ title, description, rows }: BreakdownCardProps) {
  return (
    <Card>
      <div className="grid gap-1">
        <Heading level={2}>{title}</Heading>
        <Text tone="secondary">{description}</Text>
      </div>
      {rows.length === 0 ? (
        <Text tone="secondary">Aucune candidature envoyée sur la période.</Text>
      ) : (
        <ul className="grid gap-3">
          {rows.map((row) => (
            <li key={row.key} className="grid gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium text-gray-800 dark:text-white/90">{label(row.key)}</span>
                <span className="tabular-nums text-gray-600 dark:text-gray-400">
                  {row.responded} sur {row.sent} envoi(s) · <strong className="text-gray-900 dark:text-white">{formatRate(row.responseRate)}</strong>
                </span>
              </div>
              <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.round((row.responseRate ?? 0) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
