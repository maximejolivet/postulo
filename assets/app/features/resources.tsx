import { ResourceManager } from '../components/ResourceManager';
import { CompanyLogo } from '@/components/admin/company-logo';
import { sanitizeRichText } from '@/lib/rich-text';
import { ContactDetail } from './ContactDetail';
import { CompanyDetail, logoUrl } from './CompanyDetail';
import { Building2, Handshake, Users } from 'lucide-react';
import { COMPANY_TYPES, CONTRACT_TYPES, label } from '../referential';
import type { Company, Contact, JobOffer } from '../types';

export function CompaniesPage() {
  return (
    <ResourceManager<Company>
      title="Entreprises"
      icon={Building2}
      lead="Les organisations qui recrutent, ou pour lesquelles vous travaillez."
      endpoint="/api/companies"
      itemLabel="Entreprise"
      emptyText="Aucune entreprise. Créez la première avec le bouton « Nouveau »."
      columns={[
        {
          label: 'Nom',
          render: (c) => c.name,
          cell: (c) => (
            <span className="flex items-center gap-3">
              <CompanyLogo name={c.name} src={c.hasLogo ? logoUrl(c) : null} />
              {c.name}
            </span>
          ),
        },
        { label: 'Type', render: (c) => c.type },
        { label: 'Ville', render: (c) => c.city ?? '—' },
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
        { label: 'Nom', render: (c) => c.displayName },
        { label: 'Entreprise', render: (c) => c.company?.name ?? '—' },
        { label: 'Fonction', render: (c) => c.jobTitle ?? '—' },
        { label: 'Email', render: (c) => c.email ?? '—' },
      ]}
      fields={[
        { name: 'lastName', label: 'Nom', required: true },
        { name: 'firstName', label: 'Prénom' },
        { name: 'companyId', label: 'Entreprise', required: true, relation: { endpoint: '/api/companies', placeholder: 'Choisir une entreprise' }, read: (c) => c.company.id },
        { name: 'jobTitle', label: 'Fonction' },
        { name: 'email', label: 'Email', type: 'email' },
        { name: 'phone', label: 'Téléphone' },
        { name: 'linkedinUrl', label: 'Profil LinkedIn', type: 'url' },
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
      itemLabel="Offre"
      emptyText="Aucune offre enregistrée."
      columns={[
        { label: 'Intitulé', render: (o) => o.title },
        { label: 'Entreprise', render: (o) => o.company.name },
        { label: 'Contrat', render: (o) => label(o.contractType) },
        { label: 'Lieu', render: (o) => o.location ?? '—' },
        {
          label: 'Annonce',
          render: (o) => (o.sourceUrl ? 'Lien' : '—'),
          cell: (o) =>
            o.sourceUrl ? (
              <a href={o.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
                Ouvrir l’annonce<span className="sr-only"> (nouvelle fenêtre)</span>
              </a>
            ) : (
              <span className="text-muted-foreground">—</span>
            ),
        },
      ]}
      card={{
        title: (o) => o.title,
        meta: (o) => [o.company.name, o.location].filter(Boolean).join(' · '),
        body: (o) => (o.announcedSalaryMin || o.announcedSalaryMax ? <p className="tabular-nums">{[o.announcedSalaryMin, o.announcedSalaryMax].filter(Boolean).join(' – ')} {o.currency} brut annuel</p> : null),
        details: (o) => (
          <dl className="grid gap-3">
            <div><dt className="text-muted-foreground">Entreprise</dt><dd>{o.company.name}</dd></div>
            <div><dt className="text-muted-foreground">Contrat</dt><dd>{o.contractType ? label(o.contractType) : '—'}</dd></div>
            <div><dt className="text-muted-foreground">Lieu</dt><dd>{o.location ?? '—'}</dd></div>
            <div><dt className="text-muted-foreground">Salaire annoncé</dt><dd className="tabular-nums">{o.announcedSalaryMin || o.announcedSalaryMax ? `${[o.announcedSalaryMin, o.announcedSalaryMax].filter(Boolean).join(' – ')} ${o.currency} brut annuel` : '—'}</dd></div>
            <div><dt className="text-muted-foreground">Annonce</dt><dd>{o.sourceUrl ? <a href={o.sourceUrl} target="_blank" rel="noopener noreferrer" className="break-all text-primary underline-offset-4 hover:underline">Ouvrir l’annonce<span className="sr-only"> (nouvelle fenêtre)</span></a> : '—'}</dd></div>
            {o.description && <div><dt className="text-muted-foreground">Description</dt><dd className="[&_h2]:mt-3 [&_h2]:font-heading [&_h2]:text-lg [&_h3]:mt-2 [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-primary [&_a]:underline [&_p]:my-1.5 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3" dangerouslySetInnerHTML={{ __html: sanitizeRichText(o.description) }} /></div>}
          </dl>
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
        { name: 'description', label: 'Description de l’annonce', type: 'richtext', hint: 'Collez le texte depuis le site : la mise en forme est conservée, les scripts sont retirés.' },
      ]}
    />
  );
}
