import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatRate } from '@/lib/format';
import type { Dashboard } from '@/app/types';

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
    },
    {
      label: 'Envoyées sur la période',
      value: String(data.sent.count),
      note: 'Dénominateur des taux',
      badge: null,
    },
    {
      label: 'Taux de réponse',
      value: formatRate(data.sent.responseRate),
      note: `${data.sent.responded} réponse(s) sur ${data.sent.count} envoi(s)`,
      badge: null,
    },
    {
      label: 'Relances dues',
      value: String(data.followUps.due),
      note: 'Échues aujourd’hui ou avant',
      badge: data.followUps.overdue > 0 ? `${data.followUps.overdue} en retard` : null,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.label}>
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
