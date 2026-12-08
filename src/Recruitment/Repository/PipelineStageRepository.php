<?php

declare(strict_types=1);

namespace App\Recruitment\Repository;

use App\Identity\Entity\User;
use App\Recruitment\Entity\PipelineStage;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<PipelineStage> */
class PipelineStageRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, PipelineStage::class);
    }

    public function findOwned(User $owner, string $id): ?PipelineStage
    {
        return $this->findOneBy(['id' => $id, 'owner' => $owner]);
    }

    /**
     * @return list<PipelineStage> étapes actives, dans l'ordre du pipeline
     */
    public function findActiveForOwner(User $owner): array
    {
        return $this->findBy(['owner' => $owner, 'archivedAt' => null], ['position' => 'ASC']);
    }

    /**
     * @return list<PipelineStage> toutes les étapes, y compris désactivées
     */
    public function findAllForOwner(User $owner): array
    {
        return $this->findBy(['owner' => $owner], ['position' => 'ASC']);
    }

    public function countForOwner(User $owner): int
    {
        return (int) $this->createQueryBuilder('s')
            ->select('COUNT(s.id)')->where('s.owner = :owner')->setParameter('owner', $owner)
            ->getQuery()->getSingleScalarResult();
    }
}
