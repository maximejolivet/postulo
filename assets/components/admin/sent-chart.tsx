import { useEffect, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '@/app/api';
import { Card } from '@/components/ui/surfaces';
import { Heading, Text } from '@/components/ui/typography';
import { formatDate, formatDateShort } from '@/lib/dates';
import { periodBounds, type PeriodDays } from '@/lib/period';

interface SeriesPoint {
  date: string;
  sent: number;
}

/** Courbe des envois par jour, sur la période choisie par le tableau de bord (structure reprise du gabarit MIT, données réelles). */
export function SentChart({ days }: { days: PeriodDays }) {
  const [points, setPoints] = useState<SeriesPoint[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const { from, to } = periodBounds(days);
    apiRequest<{ items: SeriesPoint[] }>(`/api/dashboard/series?from=${from}&to=${to}`)
      .then((data) => {
        setPoints(data.items);
        setError(null);
      })
      .catch(() => setError('Courbe indisponible.'));
  }, [days]);

  const total = points?.reduce((sum, point) => sum + point.sent, 0) ?? 0;

  return (
    <Card>
      <div className="grid gap-1">
        <Heading level={2}>Envois par jour</Heading>
        <Text tone="secondary">{total} envoi(s) sur la période choisie</Text>
      </div>
      <div className="h-64" role={points ? 'img' : undefined} aria-label={points ? `Graphique des envois par jour : ${total} sur la période` : undefined}>
        {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
        {!error && points === null && <p aria-busy="true" className="text-sm text-gray-600 dark:text-gray-400">Chargement…</p>}
        {points && (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="sent-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--tone-accent)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--tone-accent)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} tickFormatter={(value: string) => formatDateShort(value)} stroke="var(--muted-foreground)" fontSize={12} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} stroke="var(--muted-foreground)" fontSize={12} />
              <Tooltip
                cursor={{ stroke: 'var(--border)' }}
                contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--foreground)', fontSize: 13 }}
                labelFormatter={(value) => `Le ${formatDate(String(value))}`}
                formatter={(value) => [`${String(value)} envoi(s)`, 'Envois']}
              />
              <Area type="monotone" dataKey="sent" stroke="var(--tone-accent)" strokeWidth={2.5} fill="url(#sent-fill)" />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}
