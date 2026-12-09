import { Link } from 'react-router-dom';
import { CompanyLogo } from '@/components/admin/company-logo';
import type { CompanyRef } from '../types';
import { logoUrl } from './CompanyDetail';

/** Logo miniature suivi du nom de l'entreprise ; lien vers sa fiche si `link` est vrai. */
export function CompanyName({ company, link = false }: { company: CompanyRef; link?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <CompanyLogo name={company.name} size="xs" src={company.hasLogo ? logoUrl(company) : null} />
      {link ? (
        <Link to={`/entreprises?id=${company.id}`} className="underline-offset-4 hover:underline">
          {company.name}
        </Link>
      ) : (
        company.name
      )}
    </span>
  );
}
