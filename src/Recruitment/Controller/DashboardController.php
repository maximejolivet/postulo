<?php

declare(strict_types=1);

namespace App\Recruitment\Controller;

use App\Identity\Entity\User;
use App\Recruitment\Service\DashboardService;
use App\Shared\Api\Clock;
use App\Shared\Api\DomainRuleViolation;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;

/** Tableau de bord (UC-12). Période par défaut : 90 derniers jours. */
final class DashboardController extends AbstractController
{
    public function __construct(private readonly DashboardService $dashboard)
    {
    }

    #[Route('/api/dashboard', name: 'api_dashboard', methods: ['GET'])]
    public function dashboard(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $today = Clock::today($user);
        $to = $this->date($request->query->getString('to'), $today);
        $from = $this->date($request->query->getString('from'), $today->modify('-90 days'));
        if ($to < $from) {
            throw new DomainRuleViolation('La fin de période doit être postérieure au début.');
        }

        return $this->json($this->dashboard->metrics($user, $from, $to, $today, Clock::nowUtc()));
    }

    #[Route('/api/dashboard/series', name: 'api_dashboard_series', methods: ['GET'])]
    public function series(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $today = Clock::today($user);
        $to = $this->date($request->query->getString('to'), $today);
        $from = $this->date($request->query->getString('from'), $today->modify('-89 days'));
        if ($to < $from || $from->diff($to)->days > 366) {
            throw new DomainRuleViolation('Période invalide (1 an maximum).');
        }

        return $this->json(['items' => $this->dashboard->sentSeries($user, $from, $to)]);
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
}
