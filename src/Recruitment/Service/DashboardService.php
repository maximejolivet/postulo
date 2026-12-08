<?php

declare(strict_types=1);

namespace App\Recruitment\Service;

use App\Identity\Entity\User;
use App\Interview\Repository\InterviewRepository;
use App\Recruitment\Entity\Application;
use App\Recruitment\Repository\ApplicationRepository;
use App\Recruitment\Repository\CompensationOfferRepository;
use App\Recruitment\Repository\StageHistoryRepository;
use App\Task\Repository\TaskRepository;

/**
 * Indicateurs du tableau de bord (BR-52 à BR-59). Chaque taux expose son dénominateur ;
 * un dénominateur nul donne null (affiché « — »), jamais 0 %.
 */
final class DashboardService
{
    /** Étapes qui ne sont pas une réponse de l'entreprise (BR-54). */
    private const NON_RESPONSE_STAGES = ['Candidature envoyée', 'En attente de réponse'];

    public function __construct(
        private readonly ApplicationRepository $applications,
        private readonly StageHistoryRepository $histories,
        private readonly InterviewRepository $interviews,
        private readonly TaskRepository $tasks,
        private readonly CompensationOfferRepository $offers,
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function metrics(User $user, \DateTimeImmutable $from, \DateTimeImmutable $to, \DateTimeImmutable $today, \DateTimeImmutable $now): array
    {
        $sent = $this->applications->findSentBetween($user, $from, $to);
        $sentCount = \count($sent);
        $respondedIds = $this->respondedIds($sent);
        $sentIds = array_map(static fn (Application $a): string => (string) $a->getId(), $sent);
        $withInterview = \count($this->interviews->applicationIdsWithInterview($sentIds));
        $followUps = $this->tasks->followUpCounts($user, $today);

        return [
            'period' => ['from' => $from->format('Y-m-d'), 'to' => $to->format('Y-m-d')],
            'activeApplications' => $this->applications->countActive($user),
            'sent' => [
                'count' => $sentCount,
                'responded' => \count($respondedIds),
                'responseRate' => self::rate(\count($respondedIds), $sentCount),
                'withInterview' => $withInterview,
                'interviewRate' => self::rate($withInterview, $sentCount),
            ],
            'upcomingInterviews' => $this->interviews->countUpcomingPlanned($user, $now),
            'followUps' => ['due' => $followUps['due'], 'overdue' => $followUps['overdue']],
            // Propositions en cours ou retenues (BR-59).
            'proposals' => ['live' => $this->offers->countLive($user)],
        ];
    }

    /**
     * Candidatures envoyées ayant reçu une réponse : transition vers une autre étape, ou clôture (BR-54).
     * @param list<Application> $sent
     * @return array<string, true>
     */
    private function respondedIds(array $sent): array
    {
        $responded = [];
        foreach ($sent as $application) {
            if ($application->isClosed()) {
                $responded[(string) $application->getId()] = true;
            }
        }
        foreach ($this->histories->findForApplications($sent) as $entry) {
            if (!\in_array($entry->getToStage()->getLabel(), self::NON_RESPONSE_STAGES, true)) {
                $responded[(string) $entry->getApplication()->getId()] = true;
            }
        }

        return $responded;
    }

    private static function rate(int $numerator, int $denominator): ?float
    {
        return 0 === $denominator ? null : round($numerator / $denominator, 4) + 0.0;
    }

    /**
     * Envois par jour sur la période, jours sans envoi compris (courbe du tableau de bord).
     * @return list<array{date: string, sent: int}>
     */
    public function sentSeries(User $user, \DateTimeImmutable $from, \DateTimeImmutable $to): array
    {
        $counts = [];
        foreach ($this->applications->findSentBetween($user, $from, $to) as $application) {
            $key = $application->getSentOn()?->format('Y-m-d');
            if (null !== $key) {
                $counts[$key] = ($counts[$key] ?? 0) + 1;
            }
        }

        $series = [];
        for ($day = $from; $day <= $to; $day = $day->modify('+1 day')) {
            $key = $day->format('Y-m-d');
            $series[] = ['date' => $key, 'sent' => $counts[$key] ?? 0];
        }

        return $series;
    }
}
