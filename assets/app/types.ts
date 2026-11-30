/** Contrats de l'API (champs exposés explicitement par les contrôleurs). Identifiants en chaîne. */

export interface CurrentUser {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  theme: 'light' | 'dark' | 'system';
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  perPage: number;
}

export interface NamedRef {
  id: string;
  name: string;
}

export interface Company {
  id: string;
  name: string;
  type: string;
  website: string | null;
  sector: string | null;
  city: string | null;
  country: string | null;
  notes: string | null;
}

export interface Contact {
  id: string;
  displayName: string;
  lastName: string;
  firstName: string | null;
  company: NamedRef | null;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  linkedinUrl: string | null;
  notes: string | null;
}

export interface JobOffer {
  id: string;
  title: string;
  company: NamedRef;
  sourceUrl: string | null;
  description: string | null;
  location: string | null;
  contractType: string | null;
  announcedSalaryMin: string | null;
  announcedSalaryMax: string | null;
  currency: string;
  publishedOn: string | null;
  possibleDuplicateIds?: string[];
}

export interface StageRef {
  id: string;
  label: string;
  category: string;
}

export interface Stage extends StageRef {
  position: number;
  active: boolean;
}

export interface ApplicationSummary {
  id: string;
  title: string;
  company: NamedRef;
  endClientCompany: NamedRef | null;
  stage: StageRef;
  origin: string;
  channel: string;
  recruitmentMode: string;
  priority: string;
  kanbanPosition: number;
  sentOn: string | null;
  closed: boolean;
  closingReason: string | null;
  archived: boolean;
  sentDateMissing: boolean;
  updatedAt: string;
}

export interface ApplicationDetail extends ApplicationSummary {
  notes: string | null;
  jobOffer: { id: string; title: string } | null;
  contacts: { id: string; displayName: string }[];
  closedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  possibleDuplicateIds?: string[];
}

export interface BoardColumn {
  id: string;
  label: string;
  category: string;
  applications: ApplicationSummary[];
}

export interface HistoryEntry {
  from: { id: string; label: string } | null;
  to: { id: string; label: string };
  changedAt: string;
}

export interface Activity {
  id: string;
  type: string;
  occurredAt: string;
  content: string | null;
  contacts: { id: string; displayName: string }[];
  createdAt: string;
}
