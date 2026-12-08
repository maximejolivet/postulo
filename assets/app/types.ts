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
}

export interface Contact {
  id: string;
  displayName: string;
  lastName: string;
  firstName: string | null;
  company: NamedRef;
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
  needsFollowUp: boolean;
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
  kind: 'task' | 'test' | 'interview';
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
  proposals: { live: number } | null;
}
