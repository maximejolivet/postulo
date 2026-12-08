<?php

declare(strict_types=1);

namespace App\Recruitment\Repository;

use App\Recruitment\Entity\Application;
use App\Recruitment\Entity\StageHistory;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;
use App\Shared\Persistence\QueryResults;

/** @extends ServiceEntityRepository<StageHistory> */
class StageHistoryRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, StageHistory::class);
    }

    /**
     * @return list<StageHistory> chronologique
     */
    public function findForApplication(Application $application): array
    {
        return $this->findBy(['application' => $application], ['changedAt' => 'ASC', 'id' => 'ASC']);
    }

    /**
     * Historique de plusieurs candidatures en une requête (tableau de bord, évite le N+1).
     * @param list<Application> $applications
     * @return list<StageHistory>
     */
    public function findForApplications(array $applications): array
    {
        if ([] === $applications) {
            return [];
        }

        return QueryResults::entities($this->createQueryBuilder('h')
            ->where('h.application IN (:apps)')->setParameter('apps', $applications)
            ->orderBy('h.changedAt', 'ASC')
            ->getQuery()->getResult(), StageHistory::class);
    }
}
