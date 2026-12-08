import { type FormEvent, useState } from 'react';
import { CompanyLogo } from '@/components/admin/company-logo';
import { PropertyList } from '@/components/admin/side-panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiRequest } from '../api';
import { Field } from '../components/Field';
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
        <h2 className="font-serif text-3xl leading-tight">{company.name}</h2>
        <p className="text-muted-foreground">{[company.type, company.sector].filter(Boolean).join(' · ')}</p>
      </header>

      <section aria-labelledby="logo-entreprise" className="grid gap-3">
        <h3 id="logo-entreprise" className="text-base">
          Logo
        </h3>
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
          <Field label="Image carrée (PNG, JPEG ou WebP, 2 Mo maximum)" hint="Un logo carré s’affiche mieux. Le fichier est stocké en privé.">
            {({ id, describedBy, invalid }) => (
              <Input id={id} type="file" accept={LOGO_ACCEPT} aria-describedby={describedBy} aria-invalid={invalid} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            )}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving || !file}>
              {saving ? 'Envoi…' : hasLogo ? 'Remplacer le logo' : 'Ajouter le logo'}
            </Button>
            {hasLogo && (
              <Button type="button" variant="outline" onClick={() => void removeLogo()}>
                Retirer le logo
              </Button>
            )}
          </div>
        </form>
      </section>

      <section aria-labelledby="proprietes-entreprise" className="grid gap-3">
        <h3 id="proprietes-entreprise" className="text-base">
          Propriétés
        </h3>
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
          <h3 id="notes-entreprise" className="text-base">
            Notes
          </h3>
          <p className="whitespace-pre-wrap text-sm">{company.notes}</p>
        </section>
      )}
    </div>
  );
}
