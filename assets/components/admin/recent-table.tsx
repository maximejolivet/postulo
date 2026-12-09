import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { stageTag } from '@/app/referential';
import { formatDate } from '@/lib/dates';
import { Badge, Card } from '@/components/ui/surfaces';
import { Heading, Text } from '@/components/ui/typography';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@/components/ui/table';
import type { ApplicationSummary } from '@/app/types';

type SortKey = 'title' | 'company' | 'stage' | 'updatedAt';
type Direction = 'ascending' | 'descending';

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'title', label: 'Intitulé' },
  { key: 'company', label: 'Entreprise' },
  { key: 'stage', label: 'Étape' },
  { key: 'updatedAt', label: 'Mise à jour' },
];

function valueOf(row: ApplicationSummary, key: SortKey): string {
  switch (key) {
    case 'title':
      return row.title;
    case 'company':
      return row.company.name;
    case 'stage':
      return row.stage.label;
    case 'updatedAt':
      return row.updatedAt;
  }
}

/** Candidatures récentes, triables par colonne (aria-sort), structure reprise du gabarit MIT. */
export function RecentTable({ rows }: { rows: ApplicationSummary[] }) {
  const [sort, setSort] = useState<{ key: SortKey; direction: Direction }>({ key: 'updatedAt', direction: 'descending' });

  const sorted = useMemo(() => {
    const factor = sort.direction === 'ascending' ? 1 : -1;
    return [...rows].sort((a, b) => valueOf(a, sort.key).localeCompare(valueOf(b, sort.key), 'fr') * factor);
  }, [rows, sort]);

  function toggle(key: SortKey) {
    setSort((current) => ({
      key,
      direction: current.key === key && current.direction === 'ascending' ? 'descending' : 'ascending',
    }));
  }

  return (
    <Card className="gap-4 p-0 sm:p-0">
      <div className="grid gap-1 px-5 pt-5">
        <Heading level={2}>Candidatures récentes</Heading>
        <Text tone="secondary">Les dernières modifications, triables par colonne.</Text>
      </div>
      <div className="pb-2">
        {rows.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-gray-500 dark:text-gray-400">Aucune candidature pour le moment.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((column) => {
                  const active = sort.key === column.key;
                  const Icon = !active ? ArrowUpDown : sort.direction === 'ascending' ? ArrowUp : ArrowDown;
                  return (
                    <TableHeaderCell key={column.key} scope="col" aria-sort={active ? sort.direction : 'none'}>
                      <button type="button" onClick={() => toggle(column.key)} className="inline-flex items-center gap-1 rounded-md font-semibold hover:text-gray-800 dark:hover:text-white">
                        {column.label}
                        <Icon className="size-3.5" aria-hidden="true" />
                      </button>
                    </TableHeaderCell>
                  );
                })}
                <TableHeaderCell scope="col">Relance</TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link to={`/candidatures/${row.id}`} className="font-semibold text-gray-800 underline-offset-4 hover:underline dark:text-white/90">
                      {row.title}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link to={`/entreprises?id=${row.company.id}`} className="underline-offset-4 hover:underline">
                      {row.company.name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant={stageTag(row.stage.category)} label={row.stage.label} />
                  </TableCell>
                  <TableCell>
                    <span className="tabular-nums">{formatDate(row.updatedAt)}</span>
                  </TableCell>
                  <TableCell>
                    {row.needsFollowUp ? <Badge variant="warning" label="À relancer" /> : <span className="text-gray-500 dark:text-gray-400">—</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </Card>
  );
}
