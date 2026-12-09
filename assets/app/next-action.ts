import type { Interview, TaskItem, TechnicalTest } from './types';

export interface NextAction {
  kind: 'task' | 'interview' | 'test';
  id: string;
  title: string;
  /** Jour (AAAA-MM-JJ) pour une tâche ou un test, instant ISO pour un entretien. */
  date: string;
  overdue: boolean;
}

/**
 * Prochaine action d'une candidature (UC-21) : une tâche à faire, un entretien planifié ou un test à réaliser.
 * Les éléments en retard passent d'abord, puis le plus proche dans le temps. Les tâches et tests
 * en retard viennent du serveur ; les entretiens passés ne sont pas des actions à venir.
 */
export function pickNextAction({ tasks, interviews, tests, now }: { tasks: TaskItem[]; interviews: Interview[]; tests: TechnicalTest[]; now: Date }): NextAction | null {
  const candidates: NextAction[] = [];

  for (const task of tasks) {
    if (task.status === 'à faire') {
      candidates.push({ kind: 'task', id: task.id, title: task.title, date: task.dueOn, overdue: task.overdue });
    }
  }
  for (const interview of interviews) {
    if (interview.status === 'planifié' && Date.parse(interview.startsAt) >= now.getTime()) {
      candidates.push({ kind: 'interview', id: interview.id, title: `Entretien ${interview.type}`, date: interview.startsAt, overdue: false });
    }
  }
  for (const test of tests) {
    if (test.status === 'à réaliser' && test.dueOn !== null) {
      candidates.push({ kind: 'test', id: test.id, title: 'Test technique', date: test.dueOn, overdue: test.overdue });
    }
  }

  candidates.sort((a, b) => Number(b.overdue) - Number(a.overdue) || Date.parse(a.date) - Date.parse(b.date));

  return candidates[0] ?? null;
}
