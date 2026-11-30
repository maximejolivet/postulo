import { useEffect, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '@/app/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface SeriesPoint {
  date: string;
  sent: number;
}

const RANGES = [
  { days: 7, label: '7 jours' },
  { days: 30, label: '30 jours' },
  { days: 90, label: '3 mois' },
] as const;

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Courbe des envois par jour, avec choix de période (structure reprise du gabarit MIT, données réelles). */
export function SentChart() {
  const [days, setDays] = useState<(typeof RANGES)[number]['days']>(30);
  const [points, setPoints] = useState<SeriesPoint[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const now = new Date();
    const from = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1)));
    const to = dayKey(now);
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
      <CardHeader className="grid-cols-[1fr_auto] items-start">
        <CardTitle>Envois par jour</CardTitle>
        <CardDescription className="col-span-2">
          {total} envoi(s) sur la période choisie
        </CardDescription>
        <div role="group" aria-label="Période" className="col-start-2 row-start-1 inline-flex rounded-md border border-input bg-card p-0.5">
          {RANGES.map((range) => (
            <button
              key={range.days}
              type="button"
              aria-pressed={days === range.days}
              onClick={() => setDays(range.days)}
              className={cn('h-8 rounded-sm px-3 text-sm font-medium transition-colors', days === range.days ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-accent')}
            >
              {range.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="h-64">
        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
        {!error && points === null && <p aria-busy="true" className="text-sm text-muted-foreground">Chargement…</p>}
        {points && (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="sent-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} tickFormatter={(value: string) => value.slice(5)} stroke="var(--muted-foreground)" fontSize={12} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} stroke="var(--muted-foreground)" fontSize={12} />
              <Tooltip
                cursor={{ stroke: 'var(--border)' }}
                contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--foreground)', fontSize: 13 }}
                labelFormatter={(value) => `Le ${String(value)}`}
                formatter={(value) => [`${String(value)} envoi(s)`, 'Envois']}
              />
              <Area type="monotone" dataKey="sent" stroke="var(--primary)" strokeWidth={2} fill="url(#sent-fill)" />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
