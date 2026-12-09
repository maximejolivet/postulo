<?php

declare(strict_types=1);

namespace App\Recruitment\Service;

use App\Identity\Entity\User;
use App\Interview\Entity\Interview;
use App\Interview\Repository\InterviewRepository;
use App\Recruitment\Entity\Application;
use App\Recruitment\Repository\ApplicationRepository;
use App\Recruitment\Repository\CompensationOfferRepository;
use App\Recruitment\Repository\StageHistoryRepository;
use App\Task\Repository\TaskRepository;

/**
 * Indicateurs du tableau de bord (BR-52 à BR-59, BR-68 à BR-70). Chaque taux expose son dénominateur ;
 * un dénominateur nul donne null (affiché « — »), jamais 0 %.
 */
final class DashboardService
{
    /** Étapes qui ne sont pas une réponse de l'entreprise (BR-54). */
    private const NON_RESPONSE_STAGES = ['Candidature envoyée', 'En attente de réponse'];

    /** Candidatures sans modification depuis ce nombre de jours (BR-70). */
    public const DORMANT_AFTER_DAYS = 14;

    /** Nombre maximal d'éléments listés par section d'actions. */
    private const ACTION_LIMIT = 5;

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
            // Taux de réponse par canal et par origine, sur les candidatures envoyées de la période (BR-68).
            'byChannel' => self::breakdown($sent, $respondedIds, static fn (Application $a): string => $a->getChannel()->value),
            'byOrigin' => self::breakdown($sent, $respondedIds, static fn (Application $a): string => $a->getOrigin()->value),
            'actions' => $this->actions($user, $now),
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

    /**
     * Taux de réponse par groupe (canal, origine). Groupes triés par volume décroissant.
     * @param list<Application> $sent
     * @param array<string, true> $respondedIds
     * @param callable(Application): string $keyOf
     * @return list<array{key: string, sent: int, responded: int, responseRate: ?float}>
     */
    private static function breakdown(array $sent, array $respondedIds, callable $keyOf): array
    {
        $groups = [];
        foreach ($sent as $application) {
            $key = $keyOf($application);
            $groups[$key]['sent'] = ($groups[$key]['sent'] ?? 0) + 1;
            $groups[$key]['responded'] = ($groups[$key]['responded'] ?? 0) + (isset($respondedIds[(string) $application->getId()]) ? 1 : 0);
        }

        $rows = [];
        foreach ($groups as $key => $counts) {
            $rows[] = ['key' => (string) $key, 'sent' => $counts['sent'], 'responded' => $counts['responded'], 'responseRate' => self::rate($counts['responded'], $counts['sent'])];
        }
        usort($rows, static fn (array $a, array $b): int => ($b['sent'] <=> $a['sent']) ?: strcmp($a['key'], $b['key']));

        return $rows;
    }

    /**
     * Ce qui demande une action, indépendamment de la période : entretiens sans compte rendu (BR-69),
     * candidatures dormantes (BR-70).
     * @return array<string, mixed>
     */
    private function actions(User $owner, \DateTimeImmutable $now): array
    {
        $withoutReport = $this->interviews->findWithoutReport($owner, $now);
        $dormant = $this->applications->findDormant($owner, $now->modify('-'.self::DORMANT_AFTER_DAYS.' days'));

        return [
            'interviewsWithoutReport' => [
                'count' => \count($withoutReport),
                'items' => array_map(static fn (Interview $interview): array => [
                    'id' => (string) $interview->getId(),
                    'title' => 'Entretien '.$interview->getType()->value,
                    'startsAt' => $interview->getStartsAt()->format(\DATE_ATOM),
                    'application' => ['id' => (string) $interview->getApplication()->getId(), 'title' => $interview->getApplication()->getTitle()],
                ], \array_slice($withoutReport, 0, self::ACTION_LIMIT)),
            ],
            'dormant' => [
                'count' => \count($dormant),
                'afterDays' => self::DORMANT_AFTER_DAYS,
                'items' => array_map(static fn (Application $application): array => [
                    'id' => (string) $application->getId(),
                    'title' => $application->getTitle(),
                    'company' => $application->getCompany()->getName(),
                    'updatedAt' => $application->getUpdatedAt()->format(\DATE_ATOM),
                ], \array_slice($dormant, 0, self::ACTION_LIMIT)),
            ],
        ];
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
