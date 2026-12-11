import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CompanyLogo } from '@/components/admin/company-logo';
import { EMPTY_VALUE } from '@/components/admin/empty-value';
import { PropertyList } from '@/components/admin/side-panel';
import { Button } from '@/components/ui/button';
import { FileInput } from '@/components/ui/fields';
import { Heading } from '@/components/ui/typography';
import { Text } from '@/components/ui/typography';
import { apiRequest } from '../api';
import { CompanyLibrary } from './CompanyLibrary';
import type { Company } from '../types';
import { formatDateTime } from '@/lib/dates';

export const LOGO_ACCEPT = 'image/png,image/jpeg,image/webp';

/** URL du logo : le paramètre de version force le rechargement après un changement. */
export function logoUrl(company: Pick<Company, 'id' | 'updatedAt'>): string {
  return `/api/companies/${company.id}/logo?v=${encodeURIComponent(company.updatedAt)}`;
}

/**
 * Fiche entreprise dans le panneau « Voir » : propriétés et gestion du logo carré (PNG, JPEG ou WebP, 2 Mo).
 * Le téléversement suit le même protocole que les documents (jeton CSRF, FormData).
 */
export function CompanyDetail({ company, onChanged }: { company: Company; onChanged: () => void }) {
  const [hasLogo, setHasLogo] = useState(company.hasLogo);
  const [version, setVersion] = useState(company.updatedAt);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [relations, setRelations] = useState<Company['relations'] | null>(null);
  const [relationsStatus, setRelationsStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  // La liste ne renvoie pas les compteurs : on les charge depuis la fiche détaillée.
  const loadRelations = useCallback(() => {
    setRelationsStatus('loading');
    apiRequest<Company>(`/api/companies/${company.id}`)
      .then((full) => {
        setRelations(full.relations ?? null);
        setRelationsStatus('ready');
      })
      .catch(() => setRelationsStatus('error'));
  }, [company.id]);

  useEffect(() => {
    loadRelations();
  }, [loadRelations]);

  const previewSrc = hasLogo ? `/api/companies/${company.id}/logo?v=${encodeURIComponent(version)}` : null;

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setError('Choisissez une image.');
      return;
    }
    setSaving(true);
    setError(null);
    setStatus(null);
    const body = new FormData();
    body.append('file', file);
    try {
      const token = await fetch('/api/csrf-token', { credentials: 'same-origin' }).then((r) => r.json() as Promise<{ token: string }>);
      const response = await fetch(`/api/companies/${company.id}/logo`, { method: 'POST', body, credentials: 'same-origin', headers: { 'X-CSRF-TOKEN': token.token } });
      if (!response.ok) {
        const problem = (await response.json().catch(() => ({}))) as { title?: string };
        throw new Error(problem.title ?? 'Téléversement impossible.');
      }
      const updated = (await response.json()) as Company;
      setHasLogo(updated.hasLogo);
      setVersion(updated.updatedAt);
      setFile(null);
      setStatus('Logo enregistré.');
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Téléversement impossible.');
    } finally {
      setSaving(false);
    }
  }

  async function removeLogo() {
    setError(null);
    setStatus(null);
    try {
      await apiRequest(`/api/companies/${company.id}/logo`, { method: 'DELETE' });
      setHasLogo(false);
      setStatus('Logo retiré : les initiales s’affichent.');
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Suppression impossible.');
    }
  }

  return (
    <div className="grid content-start gap-8">
      <header className="grid gap-3">
        <CompanyLogo name={company.name} size="lg" src={previewSrc} className="size-20" />
        <Heading level={2}>{company.name}</Heading>
        <Text tone="secondary">{[company.type, company.sector].filter(Boolean).join(' · ')}</Text>
      </header>

      <details className="group rounded-xl border border-gray-200 p-4 dark:border-gray-800">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold text-gray-800 dark:text-white/90">
          Logo
          <span className="text-sm font-normal text-muted-foreground group-open:hidden">Ajouter ou modifier</span>
        </summary>
        <form onSubmit={upload} className="mt-4 grid gap-3" noValidate>
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          {status && (
            <p role="status" className="text-sm text-muted-foreground">
              {status}
            </p>
          )}
          <FileInput
            label="Image carrée (PNG, JPEG ou WebP, 2 Mo maximum)"
            description="Un logo carré s’affiche mieux. Le fichier est stocké en privé."
            accept={LOGO_ACCEPT}
            value={file}
            onChange={(next) => setFile(Array.isArray(next) ? (next[0] ?? null) : next)}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" isDisabled={saving || !file} label={saving ? 'Envoi…' : hasLogo ? 'Remplacer le logo' : 'Ajouter le logo'} />
            {hasLogo && (
              <Button type="button" variant="secondary" label="Retirer le logo" onClick={() => void removeLogo()} />
            )}
          </div>
        </form>
      </details>

      <section aria-labelledby="proprietes-entreprise" className="grid gap-3">
        <div id="proprietes-entreprise"><Heading level={3}>Propriétés</Heading></div>
        <PropertyList
          items={[
            { label: 'Type', value: company.type },
            { label: 'Secteur', value: company.sector ?? EMPTY_VALUE },
            { label: 'Ville', value: company.city ?? EMPTY_VALUE },
            { label: 'Pays', value: company.country ?? EMPTY_VALUE },
            {
              label: 'Site web',
              value: company.website ? (
                <a href={company.website} target="_blank" rel="noopener noreferrer" className="break-all text-primary underline-offset-4 hover:underline">
                  {company.website}
                  <span className="sr-only"> (nouvelle fenêtre)</span>
                </a>
              ) : (
                EMPTY_VALUE
              ),
            },
          ]}
        />
      </section>

      <section aria-labelledby="relations-entreprise" className="grid gap-3">
        <div id="relations-entreprise"><Heading level={3}>Relations</Heading></div>
        {relationsStatus === 'error' ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm font-medium text-red-600 dark:text-red-400">
            <span>Impossible de charger les relations de cette entreprise.</span>
            <Button variant="secondary" size="sm" onClick={loadRelations} label="Réessayer" />
          </div>
        ) : relationsStatus === 'loading' ? (
          <Text tone="secondary" aria-busy="true">Chargement…</Text>
        ) : relations == null ? (
          <Text tone="secondary">Aucune relation à afficher.</Text>
        ) : (
          <div className="grid gap-4 text-sm">
            <p className="text-gray-700 dark:text-gray-300">
              Dernier échange : {relations.lastExchangeAt ? formatDateTime(relations.lastExchangeAt) : 'aucun'}
            </p>
            <RelationGroup
              title="Candidatures actives"
              empty="Aucune candidature active."
              links={relations.applications.filter((a) => !a.closed).map((a) => ({ to: `/candidatures/${a.id}`, label: a.title, suffix: a.role }))}
            />
            <RelationGroup
              title="Candidatures closes"
              empty="Aucune candidature close."
              links={relations.applications.filter((a) => a.closed).map((a) => ({ to: `/candidatures/${a.id}`, label: a.title, suffix: a.role }))}
            />
            <RelationGroup
              title="Contacts"
              empty="Aucun contact."
              links={relations.contacts.map((c) => ({ to: `/contacts?id=${c.id}`, label: c.displayName }))}
            />
            <RelationGroup
              title="Offres"
              empty="Aucune offre."
              links={relations.offers.map((o) => ({ to: `/offres?id=${o.id}`, label: o.title }))}
            />
          </div>
        )}
      </section>

      <CompanyLibrary companyId={company.id} />

      {company.notes && (
        <section aria-labelledby="notes-entreprise" className="grid gap-3">
          <div id="notes-entreprise"><Heading level={3}>Notes</Heading></div>
          <p className="whitespace-pre-wrap text-sm">{company.notes}</p>
        </section>
      )}
    </div>
  );
}

/** Libellé de tag : première lettre en majuscule, le reste inchangé. */
function capitalizeFirst(text: string): string {
  return text.charAt(0).toLocaleUpperCase('fr') + text.slice(1);
}

/** Groupe de liens affichés comme des tags cliquables (candidatures, contacts, offres). */
function RelationGroup({ title, links, empty }: { title: string; links: { to: string; label: string; suffix?: string }[]; empty: string }) {
  return (
    <div className="grid gap-1.5">
      <span className="text-muted-foreground">
        {title} ({links.length})
      </span>
      {links.length === 0 ? (
        <Text tone="secondary">{empty}</Text>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {links.map((link) => (
            <li key={link.to}>
              <Link to={link.to} className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-medium text-foreground underline-offset-4 hover:underline">
                {capitalizeFirst(link.label)}
                {link.suffix && <span className="ml-1.5 text-muted-foreground">· {link.suffix}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
