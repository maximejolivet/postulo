import { Badge } from '@astryxdesign/core/Badge';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { cn } from '@/lib/utils';
import { formatRate } from '@/lib/format';
import type { Dashboard } from '@/app/types';

/** Classes complètes par teinte (Tailwind ne compile pas les classes construites dynamiquement). */
const BORDER = { teal: 'border-t-teal', sky: 'border-t-sky', olive: 'border-t-olive', signal: 'border-t-signal' } as const;

export interface StatCardsProps {
  data: Dashboard;
}

/** Rangée d'indicateurs (structure reprise de « SectionCards » du gabarit MIT, données réelles), en composants Astryx. */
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
    <Grid columns={{ minWidth: 240, max: 4 }} gap={6} columnGap={8}>
      {cards.map((card) => (
        <Card key={card.label} variant="transparent" elevation="none" padding={0} className={cn('border-0 border-t-2 pt-3', BORDER[card.tone])}>
          <VStack gap={1}>
            <HStack gap={2} justify="between">
              <Text type="label" color="secondary">
                {card.label}
              </Text>
              {card.badge && <Badge variant="warning" label={card.badge} />}
            </HStack>
            <Text type="display-3" weight="semibold" className="tabular-nums">
              {card.value}
            </Text>
            <Text type="supporting" color="secondary">
              {card.note}
            </Text>
          </VStack>
        </Card>
      ))}
    </Grid>
  );
}
