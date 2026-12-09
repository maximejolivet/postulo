import { BellRing, Briefcase, CalendarClock, Handshake, MessageSquareReply, Send, Users, type LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/surfaces';
import { formatRate } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Dashboard } from '@/app/types';

export interface StatCardsProps {
  data: Dashboard;
}

/** Chaque indicateur a sa famille de couleurs : la couleur identifie la nature du chiffre, le libellé le dit aussi. */
const TONES = {
  sky: { card: 'bg-sky-50 border-sky-200 dark:bg-sky-500/10 dark:border-sky-500/30', chip: 'bg-sky-500 text-white', value: 'text-sky-900 dark:text-sky-100', note: 'text-sky-800/80 dark:text-sky-200/70' },
  violet: { card: 'bg-violet-50 border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/30', chip: 'bg-violet-500 text-white', value: 'text-violet-900 dark:text-violet-100', note: 'text-violet-800/80 dark:text-violet-200/70' },
  emerald: { card: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/30', chip: 'bg-emerald-500 text-white', value: 'text-emerald-900 dark:text-emerald-100', note: 'text-emerald-800/80 dark:text-emerald-200/70' },
  amber: { card: 'bg-amber-50 border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/30', chip: 'bg-amber-500 text-white', value: 'text-amber-900 dark:text-amber-100', note: 'text-amber-800/80 dark:text-amber-200/70' },
  teal: { card: 'bg-teal-50 border-teal-200 dark:bg-teal-500/10 dark:border-teal-500/30', chip: 'bg-teal-500 text-white', value: 'text-teal-900 dark:text-teal-100', note: 'text-teal-800/80 dark:text-teal-200/70' },
  indigo: { card: 'bg-indigo-50 border-indigo-200 dark:bg-indigo-500/10 dark:border-indigo-500/30', chip: 'bg-indigo-500 text-white', value: 'text-indigo-900 dark:text-indigo-100', note: 'text-indigo-800/80 dark:text-indigo-200/70' },
} as const;

type Tone = keyof typeof TONES;

interface StatCard {
  label: string;
  value: string;
  note: string;
  /** Définition (BR-52 à BR-59), accessible depuis « Comment c’est calculé ». */
  help: string;
  tone: Tone;
  icon: LucideIcon;
  badge: string | null;
}

function StatCardView({ card }: { card: StatCard }) {
  const tone = TONES[card.tone];
  return (
    <section className={cn('flex flex-col gap-3 rounded-xl border p-5 shadow-theme-xs', tone.card)}>
      <div className="flex items-start justify-between gap-2">
        <span className={cn('flex size-9 items-center justify-center rounded-lg', tone.chip)}>
          <card.icon className="size-5" aria-hidden="true" />
        </span>
        {card.badge && <Badge variant="warning" label={card.badge} />}
      </div>
      <div>
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{card.label}</p>
        <p className={cn('text-3xl font-semibold tabular-nums', tone.value)}>{card.value}</p>
      </div>
      <p className={cn('text-xs', tone.note)}>{card.note}</p>
      <details className="text-xs text-gray-600 dark:text-gray-400">
        <summary className="cursor-pointer rounded font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500">
          Comment c’est calculé
        </summary>
        <p className="mt-1">{card.help}</p>
      </details>
    </section>
  );
}

/** Rangées d'indicateurs du tableau de bord : données réelles, une famille de couleurs par indicateur. */
export function StatCards({ data }: StatCardsProps) {
  const activity: StatCard[] = [
    { label: 'Candidatures actives', value: String(data.activeApplications), note: 'Ni clôturées ni archivées', help: 'Candidatures ni clôturées ni archivées (BR-52).', tone: 'sky', icon: Briefcase, badge: null },
    { label: 'Envoyées sur la période', value: String(data.sent.count), note: 'Dénominateur des taux', help: 'Candidatures dont la date d’envoi est dans la période choisie. C’est le dénominateur des taux (BR-53).', tone: 'violet', icon: Send, badge: null },
    { label: 'Taux de réponse', value: formatRate(data.sent.responseRate), note: `${data.sent.responded} réponse(s) sur ${data.sent.count} envoi(s)`, help: 'Candidatures envoyées sur la période ayant reçu une réponse, ÷ candidatures envoyées sur la période. Une réponse est un changement d’étape autre que « Candidature envoyée » ou « En attente de réponse », ou une clôture (BR-54, BR-55). Sans envoi : « — ».', tone: 'emerald', icon: MessageSquareReply, badge: null },
    { label: 'Taux d’entretien', value: formatRate(data.sent.interviewRate), note: `${data.sent.withInterview} avec entretien sur ${data.sent.count} envoi(s)`, help: 'Candidatures envoyées sur la période ayant au moins un entretien, ÷ candidatures envoyées sur la période (BR-56). Sans envoi : « — ».', tone: 'teal', icon: Users, badge: null },
  ];

  const followUp: StatCard[] = [
    { label: 'Entretiens à venir', value: String(data.upcomingInterviews), note: 'Planifiés à partir de maintenant', help: 'Entretiens planifiés dont le début est dans le futur (BR-58).', tone: 'sky', icon: CalendarClock, badge: null },
    { label: 'Propositions en cours', value: String(data.proposals.live), note: 'Reçues, en négociation ou acceptées', help: 'Propositions salariales au statut reçue, en négociation ou acceptée (BR-59).', tone: 'indigo', icon: Handshake, badge: null },
    { label: 'Relances dues', value: String(data.followUps.due), note: 'Échues aujourd’hui ou avant', help: 'Tâches de relance à faire dont l’échéance est aujourd’hui ou antérieure. Le badge compte celles dont l’échéance est passée, donc en retard (BR-57).', tone: 'amber', icon: BellRing, badge: data.followUps.overdue > 0 ? `${data.followUps.overdue} en retard` : null },
  ];

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {activity.map((card) => <StatCardView key={card.label} card={card} />)}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {followUp.map((card) => <StatCardView key={card.label} card={card} />)}
      </div>
    </div>
  );
}

/** Placeholder pendant le chargement : même nombre de cartes, annoncé aux lecteurs d'écran. */
export function StatCardsSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-6">
      <span className="sr-only">Chargement des indicateurs…</span>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-44 animate-pulse rounded-xl border border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-gray-800" />)}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
        {Array.from({ length: 3 }, (_, index) => <div key={index} className="h-44 animate-pulse rounded-xl border border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-gray-800" />)}
      </div>
    </div>
  );
}
