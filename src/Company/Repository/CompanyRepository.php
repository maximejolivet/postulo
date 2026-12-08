<?php

declare(strict_types=1);

namespace App\Company\Repository;

use App\Company\Entity\Company;
use App\Company\Enum\CompanyType;
use App\Identity\Entity\User;
use App\Shared\Api\Page;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;
use App\Shared\Persistence\QueryResults;

/** @extends ServiceEntityRepository<Company> */
class CompanyRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Company::class);
    }

    public function findOwned(User $owner, string $id): ?Company
    {
        return $this->findOneBy(['id' => $id, 'owner' => $owner]);
    }

    /**
     * @return array{0: list<Company>, 1: int}
     */
    public function paginate(User $owner, ?string $query, ?CompanyType $type, int $page, int $perPage): array
    {
        $qb = $this->createQueryBuilder('c')->where('c.owner = :owner')->setParameter('owner', $owner);
        if (null !== $query && '' !== trim($query)) {
            $qb->andWhere('LOWER(c.name) LIKE :q')->setParameter('q', '%'.mb_strtolower(trim($query)).'%');
        }
        if (null !== $type) {
            $qb->andWhere('c.type = :type')->setParameter('type', $type);
        }
        $total = (int) (clone $qb)->select('COUNT(c.id)')->getQuery()->getSingleScalarResult();
        $items = QueryResults::entities($qb->orderBy('c.name', 'ASC')
            ->setFirstResult(Page::offset($page, $perPage))
            ->setMaxResults($perPage)
            ->getQuery()->getResult(), Company::class);

        return [$items, $total];
    }

    /**
     * @return list<Company>
     */
    public function findAllForOwner(User $owner): array
    {
        return $this->findBy(['owner' => $owner], ['name' => 'ASC']);
    }
}
