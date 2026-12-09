<?php

declare(strict_types=1);

namespace App\Task\Controller;

use App\Identity\Entity\User;
use App\Interview\Entity\Interview;
use App\Interview\Entity\TechnicalTest;
use App\Interview\Repository\InterviewRepository;
use App\Interview\Repository\TechnicalTestRepository;
use App\Shared\Api\Clock;
use App\Shared\Api\DomainRuleViolation;
use App\Task\Entity\Task;
use App\Task\Repository\TaskRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;

/** Agenda : échéances à venir et en retard, entretiens, tests (UC-17, BR-29). */
final class AgendaController extends AbstractController
{
    private const MAX_RANGE_DAYS = 366;

    public function __construct(
        private readonly TaskRepository $tasks,
        private readonly InterviewRepository $interviews,
        private readonly TechnicalTestRepository $tests,
        private readonly \App\Company\Repository\ContactRepository $contacts,
        private readonly \App\Company\Repository\JobOfferRepository $offers,
    ) {
    }

    #[Route('/api/agenda', name: 'api_agenda', methods: ['GET'])]
    public function agenda(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $today = Clock::today($user);
        $from = $this->date($request->query->getString('from'), $today->modify('-7 days'));
        $to = $this->date($request->query->getString('to'), $today->modify('+30 days'));
        if ($to < $from || $from->diff($to)->days > self::MAX_RANGE_DAYS) {
            throw new DomainRuleViolation('Période invalide (1 an maximum, fin après début).');
        }
        [$startInstant] = Clock::dayBounds($from, $user->getTimezone());
        [, $endInstant] = Clock::dayBounds($to, $user->getTimezone());

        $items = [];
        foreach ($this->tasks->findOpenDueBetween($user, $from, $to) as $task) {
            $items[] = $this->taskItem($task, $today);
        }
        foreach ($this->tests->findDueBetween($user, $from, $to) as $test) {
            $items[] = $this->testItem($test, $today);
        }
        foreach ($this->interviews->findStartingBetween($user, $startInstant, $endInstant) as $interview) {
            $items[] = $this->interviewItem($interview, $user);
        }
        // Reprises de contact et dates limites d'offres : échéances sans candidature liée.
        foreach ($this->contacts->findRecontactBetween($user, $from, $to) as $contact) {
            $items[] = ['kind' => 'contact', 'id' => $contact->getId(), 'title' => 'Recontacter '.$contact->getDisplayName(), 'date' => $contact->getRecontactOn()?->format('Y-m-d'), 'overdue' => false, 'application' => null];
        }
        foreach ($this->offers->findDeadlineBetween($user, $from, $to) as $offer) {
            $items[] = ['kind' => 'offer', 'id' => $offer->getId(), 'title' => 'Date limite : '.$offer->getTitle(), 'date' => $offer->getDeadlineOn()?->format('Y-m-d'), 'overdue' => false, 'application' => null];
        }
        usort($items, static fn (array $a, array $b): int => [$a['date'], $a['kind']] <=> [$b['date'], $b['kind']]);

        $overdue = array_map(fn (Task $task) => $this->taskItem($task, $today), $this->tasks->findOverdue($user, $today));

        return $this->json([
            'period' => ['from' => $from->format('Y-m-d'), 'to' => $to->format('Y-m-d')],
            'overdue' => $overdue,
            'items' => $items,
        ]);
    }

    private function date(string $value, \DateTimeImmutable $default): \DateTimeImmutable
    {
        if ('' === $value) {
            return $default;
        }
        $parsed = \DateTimeImmutable::createFromFormat('!Y-m-d', $value);
        if (false === $parsed || $parsed->format('Y-m-d') !== $value) {
            throw new DomainRuleViolation('Date invalide (AAAA-MM-JJ).');
        }

        return $parsed;
    }

    /**
     * @return array<string, mixed>
     */
    private function taskItem(Task $task, \DateTimeImmutable $today): array
    {
        return [
            'kind' => 'task',
            'id' => $task->getId(),
            'title' => $task->getTitle(),
            'date' => $task->getDueOn()->format('Y-m-d'),
            'overdue' => $task->isOverdue($today),
            'application' => $task->getApplication() ? ['id' => $task->getApplication()->getId(), 'title' => $task->getApplication()->getTitle()] : null,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function testItem(TechnicalTest $test, \DateTimeImmutable $today): array
    {
        return [
            'kind' => 'test',
            'id' => $test->getId(),
            'title' => 'Test technique'.($test->getPlatform() ? ' ('.$test->getPlatform().')' : ''),
            'date' => $test->getDueOn()?->format('Y-m-d'),
            'overdue' => $test->isOverdue($today),
            'application' => ['id' => $test->getApplication()->getId(), 'title' => $test->getApplication()->getTitle()],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function interviewItem(Interview $interview, User $user): array
    {
        $local = $interview->getStartsAt()->setTimezone(new \DateTimeZone($user->getTimezone()));

        return [
            'kind' => 'interview',
            'id' => $interview->getId(),
            'title' => 'Entretien '.$interview->getType()->value,
            'date' => $local->format(\DATE_ATOM),
            'overdue' => false,
            'application' => ['id' => $interview->getApplication()->getId(), 'title' => $interview->getApplication()->getTitle()],
        ];
    }
}
