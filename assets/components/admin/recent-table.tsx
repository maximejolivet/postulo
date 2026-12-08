import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@astryxdesign/core/Badge';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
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
    <Card padding={0}>
      <div className="p-5 pb-3">
        <Heading level={2}>Candidatures récentes</Heading>
        <Text type="supporting" display="block">Les dernières modifications, triables par colonne.</Text>
      </div>
      <div>
        {rows.length === 0 ? (
          <p className="p-5 pt-0 text-sm text-muted-foreground">Aucune candidature pour le moment.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((column) => {
                  const active = sort.key === column.key;
                  const Icon = !active ? ArrowUpDown : sort.direction === 'ascending' ? ArrowUp : ArrowDown;
                  return (
                    <TableHeaderCell key={column.key} scope="col" aria-sort={active ? sort.direction : 'none'}>
                      <button type="button" onClick={() => toggle(column.key)} className="inline-flex items-center gap-1 rounded-sm font-semibold hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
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
                    <Link to={`/candidatures/${row.id}`} className="font-semibold underline-offset-4 hover:underline">
                      {row.title}
                    </Link>
                  </TableCell>
                  <TableCell>{row.company.name}</TableCell>
                  <TableCell>{row.stage.label}</TableCell>
                  <TableCell><span className="tabular-nums">{row.updatedAt.slice(0, 10)}</span></TableCell>
                  <TableCell>{row.needsFollowUp ? <Badge variant="warning" label="À relancer" /> : <span className="text-muted-foreground">—</span>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </Card>
  );
}
