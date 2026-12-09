import { Link } from 'react-router-dom';
import { ResourceManager } from '../components/ResourceManager';
import { CompanyLogo } from '@/components/admin/company-logo';
import { sanitizeRichText } from '@/lib/rich-text';
import { formatDate } from '@/lib/dates';
import { Badge } from '@/components/ui/surfaces';
import { ContactDetail } from './ContactDetail';
import { CompanyName } from './CompanyName';
import { OfferDocuments } from './OfferDocuments';
import { CompanyDetail, logoUrl } from './CompanyDetail';
import { CompanyDuplicates } from './CompanyDuplicates';
import { Building2, Handshake, Users } from 'lucide-react';
import { COMPANY_TYPES, CONTRACT_TYPES, companyTypeTag, contractTag, label } from '../referential';
import type { Company, Contact, JobOffer } from '../types';
import { EMPTY_VALUE } from '@/components/admin/empty-value';

export function CompaniesPage() {
  return (
    <ResourceManager<Company>
      title="Entreprises"
      icon={Building2}
      lead="Les organisations qui recrutent, ou pour lesquelles vous travaillez."
      endpoint="/api/companies"
      beforeList={(reload) => <CompanyDuplicates onMerged={reload} />}
      defaultSort={{ key: 'Nom', direction: 'ascending' }}
      itemLabel="Entreprise"
      emptyText="Aucune entreprise. Créez la première avec le bouton « Nouveau »."
      columns={[
        {
          label: 'Nom',
          render: (c) => c.name,
          sortValue: (c) => c.name,
          cell: (c) => (
            <span className="flex items-center gap-3">
              <CompanyLogo name={c.name} src={c.hasLogo ? logoUrl(c) : null} />
              <Link to={`/entreprises?id=${c.id}`} className="underline-offset-4 hover:underline">{c.name}</Link>
            </span>
          ),
        },
        { label: 'Type', render: (c) => c.type, sortValue: (c) => c.type, cell: (c) => <Badge variant={companyTypeTag(c.type)} label={label(c.type)} /> },
        { label: 'Ville', render: (c) => c.city ?? '—', sortValue: (c) => c.city, cell: (c) => c.city ?? EMPTY_VALUE },
      ]}
      card={{
        title: (c) => c.name,
        media: (c) => <CompanyLogo name={c.name} size="lg" src={c.hasLogo ? logoUrl(c) : null} />,
        sheet: (c, refresh) => <CompanyDetail company={c} onChanged={refresh} />,
        meta: (c) => [c.type, c.sector, c.city].filter(Boolean).join(' · ') || 'Sans détail',
        body: (c) =>
          c.website || c.notes ? (
            <div className="grid gap-2">
              {c.website && (
                <a href={c.website} target="_blank" rel="noopener noreferrer" className="w-fit break-all text-primary underline-offset-4 hover:underline">
                  {c.website}
                  <span className="sr-only"> (nouvelle fenêtre)</span>
                </a>
              )}
              {c.notes && <p className="line-clamp-3 whitespace-pre-wrap text-muted-foreground">{c.notes}</p>}
            </div>
          ) : null,
      }}
      fields={[
        { name: 'name', label: 'Nom', required: true },
        { name: 'type', label: 'Type', required: true, choices: COMPANY_TYPES },
        { name: 'website', label: 'Site web', type: 'url' },
        { name: 'sector', label: 'Secteur' },
        { name: 'city', label: 'Ville' },
        { name: 'country', label: 'Pays' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]}
    />
  );
}

export function ContactsPage() {
  return (
    <ResourceManager<Contact>
      title="Contacts"
      icon={Users}
      lead="Les personnes rencontrées : recruteurs, managers, relais."
      endpoint="/api/contacts"
      pageSize={25}
      defaultSort={{ key: 'Nom', direction: 'ascending' }}
      itemLabel="Contact"
      emptyText="Aucun contact pour le moment."
      card={{
        title: (c) => c.displayName,
        meta: (c) => [c.jobTitle, c.company.name].filter(Boolean).join(' · '),
        body: (c) =>
          c.email || c.phone || c.linkedinUrl ? (
            <div className="grid gap-1">
              {c.email && <a href={`mailto:${c.email}`} className="w-fit break-all text-primary underline-offset-4 hover:underline">{c.email}</a>}
              {c.phone && <span>{c.phone}</span>}
              {c.linkedinUrl && (
                <a href={c.linkedinUrl} target="_blank" rel="noopener noreferrer" className="w-fit text-primary underline-offset-4 hover:underline">
                  Profil LinkedIn<span className="sr-only"> (nouvelle fenêtre)</span>
                </a>
              )}
            </div>
          ) : null,
        sheet: (c) => <ContactDetail contact={c} />,
      }}
      columns={[
        { label: 'Nom', render: (c) => c.displayName, sortValue: (c) => c.displayName },
        {
          label: 'Entreprise',
          render: (c) => c.company?.name ?? '—',
          sortValue: (c) => c.company?.name ?? null,
          cell: (c) => (c.company ? <CompanyName company={c.company} link /> : EMPTY_VALUE),
        },
        { label: 'Fonction', render: (c) => c.jobTitle ?? '—', sortValue: (c) => c.jobTitle, cell: (c) => c.jobTitle ?? EMPTY_VALUE },
        { label: 'Email', render: (c) => c.email ?? '—', sortValue: (c) => c.email, cell: (c) => c.email ?? EMPTY_VALUE },
        { label: 'Téléphone', render: (c) => c.phone ?? '—', sortValue: (c) => c.phone, cell: (c) => c.phone ?? EMPTY_VALUE },
      ]}
      fields={[
        { name: 'lastName', label: 'Nom', required: true },
        { name: 'firstName', label: 'Prénom' },
        { name: 'companyId', label: 'Entreprise', required: true, relation: { endpoint: '/api/companies', placeholder: 'Choisir une entreprise' }, read: (c) => c.company.id },
        { name: 'jobTitle', label: 'Fonction' },
        { name: 'email', label: 'Email', type: 'email' },
        { name: 'phone', label: 'Téléphone' },
        { name: 'linkedinUrl', label: 'Profil LinkedIn', type: 'url' },
        { name: 'recontactOn', label: 'Reprendre contact le', type: 'date', hint: 'Apparaît dans l’agenda à cette date.' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]}
    />
  );
}

export function OffersPage() {
  return (
    <ResourceManager<JobOffer>
      title="Offres"
      icon={Handshake}
      lead="Les annonces que vous suivez, avec leur salaire annoncé."
      endpoint="/api/offers"
      pageSize={100}
      defaultSort={{ key: 'Publiée le', direction: 'descending' }}
      itemLabel="Offre"
      emptyText="Aucune offre enregistrée."
      filters={[
        {
          key: 'contract',
          label: 'Contrat',
          options: () => CONTRACT_TYPES.map((contract) => ({ value: contract, label: label(contract) })),
          match: (o, value) => o.contractType === value,
        },
        {
          key: 'company',
          label: 'Entreprise',
          options: (offers) =>
            [...new Map(offers.map((o) => [o.company.id, o.company.name])).entries()]
              .sort((a, b) => a[1].localeCompare(b[1], 'fr'))
              .map(([id, name]) => ({ value: id, label: name })),
          match: (o, value) => o.company.id === value,
        },
      ]}
      columns={[
        { label: 'Intitulé', render: (o) => o.title, sortValue: (o) => o.title },
        {
          label: 'Entreprise',
          render: (o) => o.company.name,
          sortValue: (o) => o.company.name,
          cell: (o) => <CompanyName company={o.company} link />,
        },
        { label: 'Contrat', render: (o) => label(o.contractType), sortValue: (o) => o.contractType, cell: (o) => (o.contractType ? <Badge variant={contractTag(o.contractType)} label={label(o.contractType)} /> : EMPTY_VALUE) },
        { label: 'Lieu', render: (o) => o.location ?? '—', sortValue: (o) => o.location, cell: (o) => o.location ?? EMPTY_VALUE },
        { label: 'Publiée le', render: (o) => formatDate(o.publishedOn), sortValue: (o) => o.publishedOn },
        {
          label: 'Annonce',
          render: (o) => (o.sourceUrl ? 'Lien' : '—'),
          cell: (o) =>
            o.sourceUrl ? (
              <a href={o.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
                Ouvrir l’annonce<span className="sr-only"> (nouvelle fenêtre)</span>
              </a>
            ) : (
              EMPTY_VALUE
            ),
        },
      ]}
      card={{
        title: (o) => o.title,
        meta: (o) => (
          <>
            <CompanyName company={o.company} />
            {o.location ? ` · ${o.location}` : ''}
          </>
        ),
        body: (o) => (o.announcedSalaryMin || o.announcedSalaryMax ? <p className="tabular-nums">{[o.announcedSalaryMin, o.announcedSalaryMax].filter(Boolean).join(' – ')} {o.currency} brut annuel</p> : null),
        details: (o) => (
          <>
          <dl className="grid gap-3">
            <div><dt className="text-muted-foreground">Entreprise</dt><dd>{o.company.name}</dd></div>
            <div><dt className="text-muted-foreground">Contrat</dt><dd>{o.contractType ? label(o.contractType) : EMPTY_VALUE}</dd></div>
            <div><dt className="text-muted-foreground">Lieu</dt><dd>{o.location ?? EMPTY_VALUE}</dd></div>
            <div><dt className="text-muted-foreground">Salaire annoncé</dt><dd className="tabular-nums">{o.announcedSalaryMin || o.announcedSalaryMax ? `${[o.announcedSalaryMin, o.announcedSalaryMax].filter(Boolean).join(' – ')} ${o.currency} brut annuel` : EMPTY_VALUE}</dd></div>
            <div><dt className="text-muted-foreground">Annonce</dt><dd>{o.sourceUrl ? <a href={o.sourceUrl} target="_blank" rel="noopener noreferrer" className="break-all text-primary underline-offset-4 hover:underline">Ouvrir l’annonce<span className="sr-only"> (nouvelle fenêtre)</span></a> : EMPTY_VALUE}</dd></div>
            {o.description && <div><dt className="text-muted-foreground">Description</dt><dd className="[&_h2]:mt-3 [&_h2]:font-heading [&_h2]:text-lg [&_h3]:mt-2 [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-primary [&_a]:underline [&_p]:my-1.5 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3" dangerouslySetInnerHTML={{ __html: sanitizeRichText(o.description) }} /></div>}
          </dl>
          <OfferDocuments offer={o} />
          </>
        ),
      }}
      fields={[
        { name: 'title', label: 'Intitulé', required: true },
        { name: 'companyId', label: 'Entreprise', required: true, relation: { endpoint: '/api/companies', placeholder: 'Choisir une entreprise' }, read: (o) => o.company.id },
        { name: 'sourceUrl', label: 'Lien de l’annonce', type: 'url', hint: 'Lien public : site de l’entreprise ou Google Drive (partage « toute personne disposant du lien »).' },
        { name: 'location', label: 'Lieu' },
        { name: 'contractType', label: 'Type de contrat', choices: CONTRACT_TYPES },
        { name: 'announcedSalaryMin', label: 'Salaire annoncé, minimum (€ brut annuel)', hint: 'Deux décimales maximum, ex. 45000.00' },
        { name: 'announcedSalaryMax', label: 'Salaire annoncé, maximum (€ brut annuel)' },
        { name: 'publishedOn', label: 'Date de publication', type: 'date' },
        { name: 'deadlineOn', label: 'Date limite de candidature', type: 'date' },
        { name: 'description', label: 'Description de l’annonce', type: 'richtext', hint: 'Collez le texte depuis le site : la mise en forme est conservée, les scripts sont retirés.' },
      ]}
    />
  );
}
