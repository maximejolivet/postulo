<?php

declare(strict_types=1);

namespace App\Recruitment\Repository;

use App\Recruitment\Entity\Application;
use App\Recruitment\Entity\StageHistory;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<StageHistory> */
class StageHistoryRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, StageHistory::class);
    }

    /** @return list<StageHistory> chronologique */
    public function findForApplication(Application $application): array
    {
        return $this->findBy(['application' => $application], ['changedAt' => 'ASC', 'id' => 'ASC']);
    }
}
