import { type ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CompanyLogo } from '@/components/admin/company-logo';
import { Badge } from '@astryxdesign/core/Badge';
import { ApiError, apiRequest } from '../api';
import type { Contact } from '../types';

interface LinkedApplication {
  id: string;
  title: string;
  company: string;
  stage: string;
  sentOn: string | null;
  closed: boolean;
}

/**
 * Fiche d'un contact, façon page Notion : en-tête, propriétés sur des filets, candidatures liées.
 * Les candidatures sont chargées à l'ouverture (données propres au compte).
 */
export function ContactDetail({ contact }: { contact: Contact }) {
  const [linked, setLinked] = useState<LinkedApplication[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLinked(null);
    apiRequest<LinkedApplication[]>(`/api/contacts/${contact.id}/applications`)
      .then((items) => active && setLinked(items))
      .catch((caught) => active && setError(caught instanceof ApiError ? caught.message : 'Chargement impossible.'));
    return () => {
      active = false;
    };
  }, [contact.id]);

  const properties: { label: string; value: ReactNode }[] = [
    { label: 'Entreprise', value: contact.company.name },
    { label: 'Fonction', value: contact.jobTitle ?? '—' },
    { label: 'Email', value: contact.email ? <a href={`mailto:${contact.email}`} className="break-all text-primary underline-offset-4 hover:underline">{contact.email}</a> : '—' },
    { label: 'Téléphone', value: contact.phone ?? '—' },
    {
      label: 'LinkedIn',
      value: contact.linkedinUrl ? (
        <a href={contact.linkedinUrl} target="_blank" rel="noopener noreferrer" className="break-all text-primary underline-offset-4 hover:underline">
          Ouvrir le profil<span className="sr-only"> (nouvelle fenêtre)</span>
        </a>
      ) : (
        '—'
      ),
    },
  ];

  return (
    <div className="grid content-start gap-8">
      <header className="grid gap-3">
        <CompanyLogo name={contact.company.name} size="lg" />
        <h2 className="font-serif text-3xl leading-tight">{contact.displayName}</h2>
        <p className="text-muted-foreground">{contact.jobTitle ?? 'Fonction non renseignée'}</p>
      </header>

      <section aria-labelledby="proprietes-contact" className="grid gap-3">
        <h3 id="proprietes-contact" className="text-base">
          Propriétés
        </h3>
        <dl className="divide-y divide-border border-y border-border text-sm">
          {properties.map((property) => (
            <div key={property.label} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-4 py-2.5">
              <dt className="text-muted-foreground">{property.label}</dt>
              <dd className="min-w-0">{property.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="candidatures-contact" className="grid gap-3">
        <h3 id="candidatures-contact" className="text-base">
          Candidatures liées{linked ? ` (${linked.length})` : ''}
        </h3>
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        {!error && linked === null && <p aria-busy="true" className="text-sm text-muted-foreground">Chargement…</p>}
        {linked && linked.length === 0 && <p className="text-sm text-muted-foreground">Aucune candidature liée. Ajoutez ce contact depuis une candidature.</p>}
        {linked && linked.length > 0 && (
          <ul className="divide-y divide-border border-y border-border text-sm">
            {linked.map((application) => (
              <li key={application.id} className="grid gap-1 py-2.5">
                <Link to={`/candidatures/${application.id}`} className="font-medium underline-offset-4 hover:underline">
                  {application.title}
                </Link>
                <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                  <span>{application.company}</span>
                  <Badge variant="neutral" label={application.stage} />
                  {application.closed && <Badge variant="neutral" label="Clôturée" />}
                  {application.sentOn && <span className="tabular-nums">Envoyée le {application.sentOn}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {contact.notes && (
        <section aria-labelledby="notes-contact" className="grid gap-3">
          <h3 id="notes-contact" className="text-base">
            Notes
          </h3>
          <p className="whitespace-pre-wrap text-sm">{contact.notes}</p>
        </section>
      )}
    </div>
  );
}
