/** Contrats de l'API (champs exposés explicitement par les contrôleurs). Identifiants en chaîne. */

export interface CurrentUser {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  theme: 'light' | 'dark' | 'system';
  isAdmin: boolean;
}

export interface AdminAccount {
  id: string;
  email: string;
  displayName: string;
  isAdmin: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  applications: number;
  documents: number;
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

/** Entreprise résumée avec son logo (offres et candidatures). */
export interface CompanyRef extends NamedRef {
  hasLogo: boolean;
  updatedAt: string;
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
  hasLogo: boolean;
  updatedAt: string;
  /** Présent sur la fiche entreprise uniquement. */
  relations?: {
    applications: { id: string; title: string; role: 'recruteuse' | 'client final'; closed: boolean }[];
    contacts: { id: string; displayName: string }[];
    offers: { id: string; title: string }[];
    /** Instant ISO du dernier échange hors notes, ou null. */
    lastExchangeAt: string | null;
  };
}

export interface Contact {
  id: string;
  displayName: string;
  lastName: string;
  firstName: string | null;
  company: CompanyRef;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  linkedinUrl: string | null;
  recontactOn?: string | null;
  notes: string | null;
}

export interface JobOffer {
  id: string;
  title: string;
  company: CompanyRef;
  sourceUrl: string | null;
  description: string | null;
  location: string | null;
  contractType: string | null;
  announcedSalaryMin: string | null;
  announcedSalaryMax: string | null;
  currency: string;
  publishedOn: string | null;
  deadlineOn?: string | null;
  possibleDuplicateIds?: string[];
}

export interface DocumentItem {
  id: string;
  type: string;
  label: string;
  originalName: string;
  sizeBytes: number;
  mimeType: string;
  uploadedAt: string;
  application: { id: string; title: string } | null;
  jobOffer: { id: string; title: string } | null;
}

export interface StageRef {
  id: string;
  label: string;
  category: string;
}

export interface Stage extends StageRef {
  position: number;
  active: boolean;
  /** Avertissement BR-22 : une candidature à cette étape doit avoir une date d'envoi. */
  sentDateRequired: boolean;
  /** Candidatures utilisant l'étape, archivées comprises. */
  applicationCount: number;
}

export interface ApplicationSummary {
  id: string;
  title: string;
  company: CompanyRef;
  endClientCompany: NamedRef | null;
  stage: StageRef;
  origin: string;
  jobOffer: { id: string; title: string } | null;
  channel: string;
  recruitmentMode: string;
  priority: string;
  kanbanPosition: number;
  sentOn: string | null;
  closed: boolean;
  closingReason: string | null;
  archived: boolean;
  sentDateMissing: boolean;
  needsFollowUp: boolean;
  updatedAt: string;
}

export interface ApplicationDetail extends ApplicationSummary {
  notes: string | null;
  contacts: { id: string; displayName: string }[];
  cvDocument?: { id: string; label: string } | null;
  closedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  possibleDuplicateIds?: string[];
  nextActionOn: string | null;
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

export interface TaskItem {
  id: string;
  title: string;
  type: string;
  status: string;
  dueOn: string;
  overdue: boolean;
  completedAt: string | null;
  application: { id: string; title: string } | null;
  company: NamedRef | null;
}

export interface Interview {
  id: string;
  type: string;
  status: string;
  startsAt: string;
  endsAt: string | null;
  location: string | null;
  report: string | null;
  participants: { id: string; displayName: string }[];
}

export interface TechnicalTest {
  id: string;
  platform: string | null;
  instructions: string | null;
  dueOn: string | null;
  status: string;
  result: string;
  notes: string | null;
  overdue: boolean;
}

export interface AgendaEntry {
  kind: 'task' | 'test' | 'interview' | 'contact' | 'offer';
  id: string;
  title: string;
  /** Jour (AAAA-MM-JJ) pour les tâches et tests, instant ISO local pour les entretiens. */
  date: string | null;
  overdue: boolean;
  application: { id: string; title: string } | null;
}

export interface Agenda {
  period: { from: string; to: string };
  overdue: AgendaEntry[];
  items: AgendaEntry[];
}

export interface Dashboard {
  period: { from: string; to: string };
  activeApplications: number;
  sent: {
    count: number;
    responded: number;
    responseRate: number | null;
    withInterview: number;
    interviewRate: number | null;
  };
  upcomingInterviews: number;
  followUps: { due: number; overdue: number };
  proposals: { live: number };
  byChannel: BreakdownRow[];
  byOrigin: BreakdownRow[];
  actions: DashboardActions;
}

/** Taux de réponse d'un groupe (canal ou origine) : dénominateur = envoyées du groupe, sur la période. */
export interface BreakdownRow {
  key: string;
  sent: number;
  responded: number;
  responseRate: number | null;
}

export interface DashboardActions {
  interviewsWithoutReport: {
    count: number;
    items: { id: string; title: string; startsAt: string; application: { id: string; title: string } }[];
  };
  dormant: {
    count: number;
    afterDays: number;
    items: { id: string; title: string; company: string; updatedAt: string }[];
  };
}
