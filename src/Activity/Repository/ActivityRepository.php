<?php

declare(strict_types=1);

namespace App\Activity\Repository;

use App\Activity\Entity\Activity;
use App\Recruitment\Entity\Application;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<Activity> */
class ActivityRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Activity::class);
    }

    /**
     * @return list<Activity> chronologie inverse (la plus récente d'abord)
     */
    public function findForApplication(Application $application): array
    {
        return $this->findBy(['application' => $application], ['occurredAt' => 'DESC', 'id' => 'DESC']);
    }
}
