<?php

declare(strict_types=1);

namespace App\Interview\Repository;

use App\Identity\Entity\User;
use App\Interview\Entity\Interview;
use App\Interview\Enum\InterviewStatus;
use App\Recruitment\Entity\Application;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;
use App\Shared\Persistence\QueryResults;
use App\Shared\Api\Scalar;

/** @extends ServiceEntityRepository<Interview> */
class InterviewRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Interview::class);
    }

    public function findOwned(User $owner, string $id): ?Interview
    {
        return $this->findOneBy(['id' => $id, 'owner' => $owner]);
    }

    /**
     * @return list<Interview>
     */
    public function findForApplication(Application $application): array
    {
        return $this->findBy(['application' => $application], ['startsAt' => 'ASC', 'id' => 'ASC']);
    }

    /**
     * Entretiens qui commencent dans l'intervalle (bornes incluses), tous statuts.
     * @return list<Interview>
     */
    public function findStartingBetween(User $owner, \DateTimeImmutable $from, \DateTimeImmutable $to): array
    {
        return QueryResults::entities($this->createQueryBuilder('i')
            ->where('i.owner = :owner')->andWhere('i.startsAt BETWEEN :from AND :to')
            ->setParameter('owner', $owner)->setParameter('from', $from)->setParameter('to', $to)
            ->orderBy('i.startsAt', 'ASC')->addOrderBy('i.id', 'ASC')
            ->getQuery()->getResult(), Interview::class);
    }

    public function countUpcomingPlanned(User $owner, \DateTimeImmutable $now): int
    {
        return (int) $this->createQueryBuilder('i')
            ->select('COUNT(i.id)')
            ->where('i.owner = :owner')->andWhere('i.status = :planned')->andWhere('i.startsAt > :now')
            ->setParameter('owner', $owner)->setParameter('planned', InterviewStatus::Planifie)->setParameter('now', $now)
            ->getQuery()->getSingleScalarResult();
    }

    /**
     * Entretiens passés, non annulés, sans compte rendu : à compléter (BR-69). Le plus récent d'abord.
     * @return list<Interview>
     */
    public function findWithoutReport(User $owner, \DateTimeImmutable $now): array
    {
        return QueryResults::entities($this->createQueryBuilder('i')
            ->where('i.owner = :owner')->andWhere('i.startsAt < :now')->andWhere('i.status <> :cancelled')->andWhere('i.report IS NULL')
            ->setParameter('owner', $owner)->setParameter('now', $now)->setParameter('cancelled', InterviewStatus::Annule)
            ->orderBy('i.startsAt', 'DESC')->addOrderBy('i.id', 'ASC')
            ->getQuery()->getResult(), Interview::class);
    }

    /**
     * Candidatures ayant au moins un entretien parmi celles données (BR-56).
     * @param list<string> $applicationIds
     * @return list<string>
     */
    public function applicationIdsWithInterview(array $applicationIds): array
    {
        if ([] === $applicationIds) {
            return [];
        }
        $rows = $this->createQueryBuilder('i')
            ->select('DISTINCT IDENTITY(i.application) AS applicationId')
            ->where('i.application IN (:ids)')->setParameter('ids', $applicationIds)
            ->getQuery()->getArrayResult();

        return array_map(static fn (array $row): string => Scalar::string($row['applicationId']), QueryResults::arrays($rows));
    }
}
