import { ResourceManager } from '../components/ResourceManager';
import { COMPANY_TYPES, CONTRACT_TYPES, label } from '../referential';
import type { Company, Contact, JobOffer } from '../types';

export function CompaniesPage() {
  return (
    <ResourceManager<Company>
      title="Entreprises"
      endpoint="/api/companies"
      itemLabel="Entreprise"
      emptyText="Aucune entreprise. Créez la première avec le bouton « Nouveau »."
      columns={[
        { label: 'Nom', render: (c) => c.name },
        { label: 'Type', render: (c) => c.type },
        { label: 'Ville', render: (c) => c.city ?? '—' },
      ]}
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
      endpoint="/api/contacts"
      itemLabel="Contact"
      emptyText="Aucun contact pour le moment."
      columns={[
        { label: 'Nom', render: (c) => c.displayName },
        { label: 'Entreprise', render: (c) => c.company?.name ?? '—' },
        { label: 'Fonction', render: (c) => c.jobTitle ?? '—' },
        { label: 'Email', render: (c) => c.email ?? '—' },
      ]}
      fields={[
        { name: 'lastName', label: 'Nom', required: true },
        { name: 'firstName', label: 'Prénom' },
        { name: 'companyId', label: 'Entreprise', relation: { endpoint: '/api/companies', placeholder: 'Aucune' }, read: (c) => c.company?.id ?? '' },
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
      endpoint="/api/offers"
      itemLabel="Offre"
      emptyText="Aucune offre enregistrée."
      columns={[
        { label: 'Intitulé', render: (o) => o.title },
        { label: 'Entreprise', render: (o) => o.company.name },
        { label: 'Contrat', render: (o) => label(o.contractType) },
        { label: 'Lieu', render: (o) => o.location ?? '—' },
      ]}
      fields={[
        { name: 'title', label: 'Intitulé', required: true },
        { name: 'companyId', label: 'Entreprise', required: true, relation: { endpoint: '/api/companies', placeholder: 'Choisir une entreprise' }, read: (o) => o.company.id },
        { name: 'sourceUrl', label: 'URL de l’annonce', type: 'url' },
        { name: 'location', label: 'Lieu' },
        { name: 'contractType', label: 'Type de contrat', choices: CONTRACT_TYPES },
        { name: 'announcedSalaryMin', label: 'Salaire annoncé, minimum (€ brut annuel)', hint: 'Deux décimales maximum, ex. 45000.00' },
        { name: 'announcedSalaryMax', label: 'Salaire annoncé, maximum (€ brut annuel)' },
        { name: 'publishedOn', label: 'Date de publication', type: 'date' },
        { name: 'description', label: 'Description', type: 'textarea', hint: 'Texte copié : il est enregistré tel quel et n’est jamais exécuté.' },
      ]}
    />
  );
}
