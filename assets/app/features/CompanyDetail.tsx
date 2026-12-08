import { type FormEvent, useState } from 'react';
import { CompanyLogo } from '@/components/admin/company-logo';
import { PropertyList } from '@/components/admin/side-panel';
import { Button } from '@astryxdesign/core/Button';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { apiRequest } from '../api';
import type { Company } from '../types';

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
        <Text type="supporting" display="block">{[company.type, company.sector].filter(Boolean).join(' · ')}</Text>
      </header>

      <section aria-labelledby="logo-entreprise" className="grid gap-3">
        <div id="logo-entreprise"><Heading level={3}>Logo</Heading></div>
        <form onSubmit={upload} className="grid gap-3" noValidate>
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
      </section>

      <section aria-labelledby="proprietes-entreprise" className="grid gap-3">
        <div id="proprietes-entreprise"><Heading level={3}>Propriétés</Heading></div>
        <PropertyList
          items={[
            { label: 'Type', value: company.type },
            { label: 'Secteur', value: company.sector ?? '—' },
            { label: 'Ville', value: company.city ?? '—' },
            { label: 'Pays', value: company.country ?? '—' },
            {
              label: 'Site web',
              value: company.website ? (
                <a href={company.website} target="_blank" rel="noopener noreferrer" className="break-all text-primary underline-offset-4 hover:underline">
                  {company.website}
                  <span className="sr-only"> (nouvelle fenêtre)</span>
                </a>
              ) : (
                '—'
              ),
            },
          ]}
        />
      </section>

      {company.notes && (
        <section aria-labelledby="notes-entreprise" className="grid gap-3">
          <div id="notes-entreprise"><Heading level={3}>Notes</Heading></div>
          <p className="whitespace-pre-wrap text-sm">{company.notes}</p>
        </section>
      )}
    </div>
  );
}
