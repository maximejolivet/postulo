import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { formatRate } from '@/lib/format';
import type { Dashboard } from '@/app/types';

/** Classes complètes par teinte (Tailwind ne compile pas les classes construites dynamiquement). */
const BORDER = { teal: 'border-l-teal', sky: 'border-l-sky', olive: 'border-l-olive', signal: 'border-l-signal' } as const;

export interface StatCardsProps {
  data: Dashboard;
}

/** Rangée d'indicateurs (structure reprise de « SectionCards » du gabarit MIT, données réelles). */
export function StatCards({ data }: StatCardsProps) {
  const cards = [
    {
      label: 'Candidatures actives',
      value: String(data.activeApplications),
      note: 'Ni clôturées ni archivées',
      badge: null,
      tone: 'teal' as const,
    },
    {
      label: 'Envoyées sur la période',
      value: String(data.sent.count),
      note: 'Dénominateur des taux',
      badge: null,
      tone: 'sky' as const,
    },
    {
      label: 'Taux de réponse',
      value: formatRate(data.sent.responseRate),
      note: `${data.sent.responded} réponse(s) sur ${data.sent.count} envoi(s)`,
      badge: null,
      tone: 'olive' as const,
    },
    {
      label: 'Relances dues',
      value: String(data.followUps.due),
      note: 'Échues aujourd’hui ou avant',
      badge: data.followUps.overdue > 0 ? `${data.followUps.overdue} en retard` : null,
      tone: 'signal' as const,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.label} className={cn('border-l-4', BORDER[card.tone])}>
          <CardHeader>
            <CardDescription>{card.label}</CardDescription>
            <CardTitle className="text-3xl font-semibold tabular-nums">{card.value}</CardTitle>
            {card.badge && (
              <CardAction>
                <Badge variant="signal">{card.badge}</Badge>
              </CardAction>
            )}
          </CardHeader>
          <CardContent className="pt-0 text-sm text-muted-foreground">{card.note}</CardContent>
        </Card>
      ))}
    </div>
  );
}
