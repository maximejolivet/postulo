<?php

declare(strict_types=1);

namespace App\Interview\Repository;

use App\Identity\Entity\User;
use App\Interview\Entity\TechnicalTest;
use App\Recruitment\Entity\Application;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;
use App\Shared\Persistence\QueryResults;

/** @extends ServiceEntityRepository<TechnicalTest> */
class TechnicalTestRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, TechnicalTest::class);
    }

    public function findOwned(User $owner, string $id): ?TechnicalTest
    {
        return $this->findOneBy(['id' => $id, 'owner' => $owner]);
    }

    /**
     * @return list<TechnicalTest>
     */
    public function findForApplication(Application $application): array
    {
        return $this->findBy(['application' => $application], ['id' => 'ASC']);
    }

    /**
     * Tests à réaliser avec une échéance dans l'intervalle (bornes incluses).
     * @return list<TechnicalTest>
     */
    public function findDueBetween(User $owner, \DateTimeImmutable $from, \DateTimeImmutable $to): array
    {
        return QueryResults::entities($this->createQueryBuilder('t')
            ->where('t.owner = :owner')->andWhere('t.dueOn BETWEEN :from AND :to')
            ->andWhere("t.status = :todo")
            ->setParameter('owner', $owner)->setParameter('from', $from)->setParameter('to', $to)
            ->setParameter('todo', \App\Interview\Enum\TestStatus::AReealiser)
            ->orderBy('t.dueOn', 'ASC')->addOrderBy('t.id', 'ASC')
            ->getQuery()->getResult(), TechnicalTest::class);
    }
}
