import { type ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CompanyLogo } from '@/components/admin/company-logo';
import { Badge } from '@/components/ui/surfaces';
import { EMPTY_VALUE } from '@/components/admin/empty-value';
import { Heading } from '@/components/ui/typography';
import { Text } from '@/components/ui/typography';
import { ApiError, apiRequest } from '../api';
import type { Contact } from '../types';

import { formatDate } from '@/lib/dates';
import { stageTag } from '../referential';
interface LinkedApplication {
  id: string;
  title: string;
  company: string;
  stage: string;
  stageCategory: string;
  sentOn: string | null;
  closed: boolean;
}

/**
 * Fiche d'un contact : en-tête, propriétés sur des filets, candidatures liées.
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
    { label: 'Fonction', value: contact.jobTitle ?? EMPTY_VALUE },
    { label: 'Email', value: contact.email ? <a href={`mailto:${contact.email}`} className="break-all text-primary underline-offset-4 hover:underline">{contact.email}</a> : EMPTY_VALUE },
    { label: 'Téléphone', value: contact.phone ?? EMPTY_VALUE },
    {
      label: 'LinkedIn',
      value: contact.linkedinUrl ? (
        <a href={contact.linkedinUrl} target="_blank" rel="noopener noreferrer" className="break-all text-primary underline-offset-4 hover:underline">
          Ouvrir le profil<span className="sr-only"> (nouvelle fenêtre)</span>
        </a>
      ) : (
        EMPTY_VALUE
      ),
    },
  ];

  return (
    <div className="grid content-start gap-8">
      <header className="grid gap-3">
        <CompanyLogo name={contact.company.name} size="lg" />
        <Heading level={2}>{contact.displayName}</Heading>
        <Text tone="secondary">{contact.jobTitle ?? 'Fonction non renseignée'}</Text>
      </header>

      <section aria-labelledby="proprietes-contact" className="grid gap-3">
        <div id="proprietes-contact"><Heading level={3}>Propriétés</Heading></div>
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
        <div id="candidatures-contact"><Heading level={3}>Candidatures liées{linked ? ` (${linked.length})` : ''}</Heading></div>
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        {!error && linked === null && <Text tone="secondary" aria-busy="true">Chargement…</Text>}
        {linked && linked.length === 0 && <Text tone="secondary">Aucune candidature liée. Ajoutez ce contact depuis une candidature.</Text>}
        {linked && linked.length > 0 && (
          <ul className="divide-y divide-border border-y border-border text-sm">
            {linked.map((application) => (
              <li key={application.id} className="grid gap-1 py-2.5">
                <Link to={`/candidatures/${application.id}`} className="font-medium underline-offset-4 hover:underline">
                  {application.title}
                </Link>
                <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                  <span>{application.company}</span>
                  <Badge variant={stageTag(application.stageCategory)} label={application.stage} />
                  {application.closed && <Badge variant="neutral" label="Clôturée" />}
                  {application.sentOn && <span className="tabular-nums">Envoyée le {formatDate(application.sentOn)}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {contact.notes && (
        <section aria-labelledby="notes-contact" className="grid gap-3">
          <div id="notes-contact"><Heading level={3}>Notes</Heading></div>
          <p className="whitespace-pre-wrap text-sm">{contact.notes}</p>
        </section>
      )}
    </div>
  );
}
