<?php

declare(strict_types=1);

namespace App\Recruitment\Repository;

use App\Identity\Entity\User;
use App\Recruitment\Entity\SavedFilter;
use App\Shared\Persistence\QueryResults;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<SavedFilter> */
final class SavedFilterRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, SavedFilter::class);
    }

    /**
     * @return list<SavedFilter>
     */
    public function findForOwner(User $owner, string $scope): array
    {
        return QueryResults::entities($this->createQueryBuilder('f')
            ->where('f.owner = :owner')->andWhere('f.scope = :scope')
            ->setParameter('owner', $owner)->setParameter('scope', $scope)
            ->orderBy('f.name', 'ASC')->addOrderBy('f.id', 'ASC')
            ->getQuery()->getResult(), SavedFilter::class);
    }

    public function findOwned(User $owner, string $id): ?SavedFilter
    {
        return $this->findOneBy(['id' => $id, 'owner' => $owner]);
    }
}
