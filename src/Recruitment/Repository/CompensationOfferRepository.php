<?php

declare(strict_types=1);

namespace App\Recruitment\Repository;

use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use App\Recruitment\Entity\CompensationOffer;
use App\Recruitment\Enum\CompensationStatus;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<CompensationOffer> */
class CompensationOfferRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, CompensationOffer::class);
    }

    public function findOwned(User $owner, string $id): ?CompensationOffer
    {
        return $this->findOneBy(['id' => $id, 'owner' => $owner]);
    }

    /**
     * @return list<CompensationOffer> chronologie : la plus récente d'abord
     */
    public function findForApplication(Application $application): array
    {
        return $this->findBy(['application' => $application], ['updatedAt' => 'DESC', 'id' => 'DESC']);
    }

    /** Propositions en cours ou retenues (BR-59). */
    public function countLive(User $owner): int
    {
        return (int) $this->createQueryBuilder('c')
            ->select('COUNT(c.id)')
            ->where('c.owner = :owner')->andWhere('c.status IN (:statuses)')
            ->setParameter('owner', $owner)
            ->setParameter('statuses', [CompensationStatus::Recue, CompensationStatus::EnNegociation, CompensationStatus::Acceptee])
            ->getQuery()->getSingleScalarResult();
    }
}
