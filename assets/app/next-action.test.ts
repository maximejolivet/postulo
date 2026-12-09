import { describe, expect, it } from 'vitest';
import type { Interview, TaskItem, TechnicalTest } from './types';
import { pickNextAction } from './next-action';

const now = new Date('2026-12-09T10:00:00+01:00');

function task(overrides: Partial<TaskItem>): TaskItem {
  return { id: '1', title: 'Relancer', type: 'relance', status: 'à faire', dueOn: '2026-12-12', overdue: false, completedAt: null, application: null, company: null, ...overrides };
}

function interview(overrides: Partial<Interview>): Interview {
  return { id: '2', type: 'technique', status: 'planifié', startsAt: '2026-12-10T14:00:00+01:00', endsAt: null, location: null, report: null, participants: [], ...overrides };
}

function test_(overrides: Partial<TechnicalTest>): TechnicalTest {
  return { id: '3', platform: null, instructions: null, dueOn: '2026-12-15', status: 'à réaliser', result: '', notes: null, overdue: false, ...overrides };
}

describe('pickNextAction', () => {
  it('renvoie null sans action à venir', () => {
    expect(pickNextAction({ tasks: [], interviews: [], tests: [], now })).toBeNull();
  });

  it('choisit la tâche en retard avant un entretien plus proche', () => {
    const next = pickNextAction({
      tasks: [task({ id: '1', dueOn: '2026-12-02', overdue: true })],
      interviews: [interview({})],
      tests: [],
      now,
    });

    expect(next).toMatchObject({ kind: 'task', id: '1', overdue: true });
  });

  it('prend le plus proche parmi les actions non en retard', () => {
    const next = pickNextAction({
      tasks: [task({ dueOn: '2026-12-20' })],
      interviews: [interview({ startsAt: '2026-12-10T14:00:00+01:00' })],
      tests: [test_({ dueOn: '2026-12-15' })],
      now,
    });

    expect(next).toMatchObject({ kind: 'interview', id: '2', title: 'Entretien technique' });
  });

  it('ignore les entretiens passés, annulés ou réalisés, ainsi que les tâches terminées', () => {
    const next = pickNextAction({
      tasks: [task({ status: 'terminée' })],
      interviews: [interview({ startsAt: '2026-12-08T09:00:00+01:00' }), interview({ id: '9', status: 'annulé' })],
      tests: [test_({ status: 'terminé' })],
      now,
    });

    expect(next).toBeNull();
  });

  it('ignore un test sans échéance', () => {
    expect(pickNextAction({ tasks: [], interviews: [], tests: [test_({ dueOn: null })], now })).toBeNull();
  });
});
