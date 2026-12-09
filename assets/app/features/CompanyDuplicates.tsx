import { useCallback, useEffect, useState } from 'react';
import { Card } from '@/components/ui/surfaces';
import { Heading } from '@/components/ui/typography';
import { Text } from '@/components/ui/typography';
import { Button } from '@/components/ui/button';
import { ApiError, apiRequest } from '../api';

interface DuplicateCompany {
  id: string;
  name: string;
  type: string;
  hasLogo: boolean;
  relations: { applications: number; contacts: number; offers: number };
}

interface DuplicateGroup {
  key: string;
  companies: DuplicateCompany[];
}

/**
 * Doublons probables d'entreprises (même nom une fois normalisé). La fusion rattache toutes les données
 * de l'autre fiche à celle conservée, puis supprime l'autre : elle exige une confirmation explicite.
 */
export function CompanyDuplicates({ onMerged }: { onMerged: () => void }) {
  const [groups, setGroups] = useState<DuplicateGroup[]>([]);
  const [pendingKeep, setPendingKeep] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setGroups(await apiRequest<DuplicateGroup[]>('/api/companies/duplicates'));
    } catch {
      setError('Détection des doublons indisponible.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function merge(group: DuplicateGroup, keepId: string) {
    setBusy(true);
    setError(null);
    try {
      for (const company of group.companies) {
        if (company.id !== keepId) {
          await apiRequest('/api/companies/merge', { method: 'POST', body: { keepId, dropId: company.id } });
        }
      }
      setPendingKeep(null);
      onMerged();
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Fusion impossible.');
    } finally {
      setBusy(false);
    }
  }

  if (groups.length === 0 && error === null) return null;

  return (
    <section aria-labelledby="titre-doublons" className="grid gap-3">
      <Card>
        <div className="grid gap-4">
          <div id="titre-doublons">
            <Heading level={2}>Doublons probables</Heading>
          </div>
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          {groups.map((group) => (
            <div key={group.key} className="grid gap-2 border-t border-border pt-3 first:border-t-0 first:pt-0">
              <Text tone="secondary">Choisissez la fiche à conserver. Les autres seront fusionnées dedans puis supprimées.</Text>
              <ul className="grid gap-2">
                {group.companies.map((company) => {
                  const others = group.companies.filter((other) => other.id !== company.id);
                  const counts = `${company.relations.applications} candidature(s) · ${company.relations.contacts} contact(s) · ${company.relations.offers} offre(s)`;
                  return (
                    <li key={company.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span>
                        <strong>{company.name}</strong> <span className="text-muted-foreground">({counts})</span>
                      </span>
                      {pendingKeep === company.id ? (
                        <span className="flex flex-wrap items-center gap-2">
                          <span role="status">
                            Fusionner {others.map((other) => `« ${other.name} »`).join(', ')} dans « {company.name} » ? Action irréversible.
                          </span>
                          <Button variant="primary" size="sm" isDisabled={busy} onClick={() => void merge(group, company.id)} label="Confirmer la fusion" />
                          <Button variant="secondary" size="sm" isDisabled={busy} onClick={() => setPendingKeep(null)} label="Annuler" />
                        </span>
                      ) : (
                        <Button variant="secondary" size="sm" isDisabled={busy || pendingKeep !== null} onClick={() => setPendingKeep(company.id)} label={`Conserver « ${company.name} »`} />
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </Card>
    </section>
  );
}
